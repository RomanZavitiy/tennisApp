"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { requireOnboardedUser } from "@/lib/auth/require-onboarded-user";
import { db } from "@/lib/db";
import {
  canDoCourtAction,
  type CourtAction,
  type CourtBookingState,
} from "@/lib/offers/court-booker";
import { markOfferCourtBooked } from "@/lib/offers/mark-court-booked";
import { courtDetailsSchema } from "@/lib/validation/court-details";

// "Who books the court?" on an offer's page (booking hand-off, 2026-12-03;
// marking it booked is task 2.13's, moved here from actions.ts). Who may do
// what is lib/offers/court-booker.ts; each action reloads the offer and
// checks again, whatever the page showed.

export type CourtActionResult = { ok: true } | { ok: false; message: string };

async function loadCourtState(
  offerId: unknown,
  viewerId: string,
): Promise<{
  offerId: string;
  offer: CourtBookingState;
  isParticipant: boolean;
} | null> {
  const id = z.uuid().safeParse(offerId);
  if (!id.success) {
    return null;
  }
  const offer = await db.sparringOffer.findUnique({
    where: { id: id.data },
    select: {
      status: true,
      startsAt: true,
      authorId: true,
      courtStatus: true,
      courtBookerId: true,
    },
  });
  if (!offer) {
    return null;
  }
  const isParticipant =
    offer.authorId === viewerId ||
    (await db.offerJoin.count({
      where: { offerId: id.data, userId: viewerId, status: "ACCEPTED" },
    })) > 0;
  return { offerId: id.data, offer, isParticipant };
}

async function refusal(
  action: CourtAction,
  state: Awaited<ReturnType<typeof loadCourtState>>,
  viewerId: string,
): Promise<string | null> {
  const tErrors = await getTranslations("Errors");
  if (!state) {
    return tErrors("offerNotFound");
  }
  const allowed = canDoCourtAction(
    action,
    state.offer,
    { id: viewerId, isParticipant: state.isParticipant },
    new Date(),
  );
  if (allowed) {
    return null;
  }
  // Someone who isn't in the game learns nothing about it.
  return state.isParticipant
    ? tErrors("courtChangedMeanwhile")
    : tErrors("offerNotFound");
}

/** "I'll book it": a player of the game takes the court on. */
export async function claimCourt(offerId: unknown): Promise<CourtActionResult> {
  const viewer = await requireOnboardedUser();
  const state = await loadCourtState(offerId, viewer.id);
  const refused = await refusal("CLAIM", state, viewer.id);
  if (refused || !state) {
    return { ok: false, message: refused ?? "" };
  }
  // Two players pressing at once: only the first write finds the court
  // still unclaimed (CLAIM is only allowed while it's ANY with no booker).
  const { count } = await db.sparringOffer.updateMany({
    where: { id: state.offerId, courtStatus: "ANY", courtBookerId: null },
    data: { courtBookerId: viewer.id },
  });
  if (count === 0) {
    const tErrors = await getTranslations("Errors");
    return { ok: false, message: tErrors("courtChangedMeanwhile") };
  }
  revalidatePath(`/offers/${state.offerId}`);
  return { ok: true };
}

/**
 * "I can't book it after all": the court goes back to nobody (ANY) — for
 * the author who posted WILL_BOOK too, so the others can step in.
 */
export async function releaseCourt(
  offerId: unknown,
): Promise<CourtActionResult> {
  const viewer = await requireOnboardedUser();
  const state = await loadCourtState(offerId, viewer.id);
  const refused = await refusal("RELEASE", state, viewer.id);
  if (refused || !state) {
    return { ok: false, message: refused ?? "" };
  }
  await db.sparringOffer.updateMany({
    where: { id: state.offerId, courtStatus: { not: "BOOKED" } },
    data: { courtBookerId: null, courtStatus: "ANY" },
  });
  revalidatePath(`/offers/${state.offerId}`);
  return { ok: true };
}

/**
 * The court is booked (task 2.13): by the author, or by the player who
 * took it on. One click sets courtStatus, keeps who booked it and the court
 * they noted, and tells everyone else in the game.
 */
export async function markCourtBooked(
  offerId: unknown,
  courtDetails?: unknown,
): Promise<CourtActionResult> {
  const viewer = await requireOnboardedUser();
  const state = await loadCourtState(offerId, viewer.id);
  // Already booked is a success, not an error: either side may get there
  // first, and the page will show the booked court either way.
  if (state?.offer.courtStatus === "BOOKED") {
    return { ok: true };
  }
  const refused = await refusal("MARK_BOOKED", state, viewer.id);
  if (refused || !state) {
    return { ok: false, message: refused ?? "" };
  }
  const details = courtDetailsSchema.safeParse(courtDetails);
  if (!details.success) {
    const tErrors = await getTranslations("Errors");
    return { ok: false, message: tErrors("courtDetailsTooLong") };
  }

  await markOfferCourtBooked(state.offerId, viewer.id, {
    courtDetails: details.data,
  });

  revalidatePath(`/offers/${state.offerId}`);
  return { ok: true };
}
