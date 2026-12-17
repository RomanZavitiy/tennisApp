import type { CourtStatus, OfferStatus } from "@/lib/generated/prisma/enums";

// Booking hand-off (2026-12-03): at a club booked through an outside system
// (tenis4U, twojtenis...) only one player of a game has to go there. The
// offer says who: `courtBookerId` once someone has said "I'll book", else
// the author when the offer was posted as WILL_BOOK ("I'll book once we
// agree"). ANY with nobody named yet is the open question the page asks.
// Pure rules here; the server actions (app/offers/[id]/court-actions.ts)
// load the state, check these, and write.

export type CourtBookingState = {
  status: OfferStatus;
  startsAt: Date;
  authorId: string;
  courtStatus: CourtStatus;
  courtBookerId: string | null;
};

export type CourtAction = "CLAIM" | "RELEASE" | "MARK_BOOKED";

/** Who is booking the court, or null while nobody has said they will. */
export function courtBookerOf(
  offer: Pick<CourtBookingState, "authorId" | "courtStatus" | "courtBookerId">,
): string | null {
  if (offer.courtBookerId) {
    return offer.courtBookerId;
  }
  return offer.courtStatus === "WILL_BOOK" ? offer.authorId : null;
}

/**
 * Whether `viewerId` may do `action` now. `isParticipant`: the author or an
 * accepted player — the only people the court question concerns.
 * - CLAIM: a participant, while nobody is booking yet, before the game.
 * - RELEASE: the booker, before the game ("I can't after all").
 * - MARK_BOOKED: the booker, or the author at any point (task 2.13 let the
 *   author mark it before this existed, and still does).
 * Nothing changes once the court is booked or the offer is cancelled.
 */
export function canDoCourtAction(
  action: CourtAction,
  offer: CourtBookingState,
  viewer: { id: string; isParticipant: boolean },
  now: Date,
): boolean {
  if (offer.status === "CANCELLED" || offer.courtStatus === "BOOKED") {
    return false;
  }
  const booker = courtBookerOf(offer);
  const beforeGame = offer.startsAt > now;
  switch (action) {
    case "CLAIM":
      return viewer.isParticipant && booker === null && beforeGame;
    case "RELEASE":
      return booker === viewer.id && beforeGame;
    case "MARK_BOOKED":
      return viewer.id === offer.authorId || booker === viewer.id;
  }
}

export type CourtCardKind = "BOOKED" | "YOU_BOOK" | "OTHER_BOOKS" | "NOBODY";

/**
 * Which "who books the court?" card a viewer sees, or null for none: only
 * the game's players, only once someone has joined (an author still alone
 * keeps task 2.13's "Booked the court?" banner), never on a cancelled game,
 * and an unbooked court stops being asked about once the game has started.
 */
export function courtCardKind(
  offer: CourtBookingState & { acceptedCount: number },
  viewer: { id: string; isParticipant: boolean },
  now: Date,
): CourtCardKind | null {
  if (
    !viewer.isParticipant ||
    offer.status === "CANCELLED" ||
    offer.acceptedCount === 0
  ) {
    return null;
  }
  if (offer.courtStatus === "BOOKED") {
    return "BOOKED";
  }
  if (offer.startsAt <= now) {
    return null;
  }
  const booker = courtBookerOf(offer);
  if (booker === null) {
    return "NOBODY";
  }
  return booker === viewer.id ? "YOU_BOOK" : "OTHER_BOOKS";
}
