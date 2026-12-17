import { describe, expect, it } from "vitest";

import {
  canDoCourtAction,
  courtBookerOf,
  courtCardKind,
  type CourtBookingState,
} from "@/lib/offers/court-booker";

const AUTHOR = "author";
const PLAYER = "player";
const OTHER = "other";
const NOW = new Date("2026-12-03T12:00:00Z");
const LATER = new Date("2026-12-04T18:00:00Z");
const EARLIER = new Date("2026-12-02T18:00:00Z");

function offer(over: Partial<CourtBookingState> = {}): CourtBookingState {
  return {
    status: "OPEN",
    startsAt: LATER,
    authorId: AUTHOR,
    courtStatus: "ANY",
    courtBookerId: null,
    ...over,
  };
}

const participant = (id: string) => ({ id, isParticipant: true });

describe("courtBookerOf", () => {
  it("is whoever said they'd book it", () => {
    expect(courtBookerOf(offer({ courtBookerId: PLAYER }))).toBe(PLAYER);
  });

  it("is the author on an offer posted as WILL_BOOK", () => {
    expect(courtBookerOf(offer({ courtStatus: "WILL_BOOK" }))).toBe(AUTHOR);
  });

  it("is nobody on ANY until someone says so", () => {
    expect(courtBookerOf(offer())).toBeNull();
  });

  it("is nobody known on a court booked before hand-off existed", () => {
    expect(courtBookerOf(offer({ courtStatus: "BOOKED" }))).toBeNull();
  });
});

describe("canDoCourtAction", () => {
  it("lets a player of the game claim an unclaimed court", () => {
    expect(canDoCourtAction("CLAIM", offer(), participant(PLAYER), NOW)).toBe(
      true,
    );
  });

  it("lets nobody outside the game claim it", () => {
    expect(
      canDoCourtAction(
        "CLAIM",
        offer(),
        { id: OTHER, isParticipant: false },
        NOW,
      ),
    ).toBe(false);
  });

  it("refuses a claim once someone is booking", () => {
    expect(
      canDoCourtAction(
        "CLAIM",
        offer({ courtBookerId: PLAYER }),
        participant(AUTHOR),
        NOW,
      ),
    ).toBe(false);
    expect(
      canDoCourtAction(
        "CLAIM",
        offer({ courtStatus: "WILL_BOOK" }),
        participant(PLAYER),
        NOW,
      ),
    ).toBe(false);
  });

  it("refuses a claim after the game started", () => {
    expect(
      canDoCourtAction(
        "CLAIM",
        offer({ startsAt: EARLIER }),
        participant(PLAYER),
        NOW,
      ),
    ).toBe(false);
  });

  it("lets only the booker release, the WILL_BOOK author included", () => {
    const claimed = offer({ courtBookerId: PLAYER });
    expect(canDoCourtAction("RELEASE", claimed, participant(PLAYER), NOW)).toBe(
      true,
    );
    expect(canDoCourtAction("RELEASE", claimed, participant(AUTHOR), NOW)).toBe(
      false,
    );
    expect(
      canDoCourtAction(
        "RELEASE",
        offer({ courtStatus: "WILL_BOOK" }),
        participant(AUTHOR),
        NOW,
      ),
    ).toBe(true);
  });

  it("lets the booker or the author mark it booked, nobody else", () => {
    const claimed = offer({ courtBookerId: PLAYER });
    expect(
      canDoCourtAction("MARK_BOOKED", claimed, participant(PLAYER), NOW),
    ).toBe(true);
    expect(
      canDoCourtAction("MARK_BOOKED", claimed, participant(AUTHOR), NOW),
    ).toBe(true);
    expect(
      canDoCourtAction("MARK_BOOKED", claimed, participant(OTHER), NOW),
    ).toBe(false);
  });

  it("changes nothing on a booked court or a cancelled game", () => {
    for (const action of ["CLAIM", "RELEASE", "MARK_BOOKED"] as const) {
      expect(
        canDoCourtAction(
          action,
          offer({ courtStatus: "BOOKED", courtBookerId: AUTHOR }),
          participant(AUTHOR),
          NOW,
        ),
      ).toBe(false);
      expect(
        canDoCourtAction(
          action,
          offer({ status: "CANCELLED", courtBookerId: AUTHOR }),
          participant(AUTHOR),
          NOW,
        ),
      ).toBe(false);
    }
  });
});

describe("courtCardKind", () => {
  const withPlayers = (over: Partial<CourtBookingState> = {}) => ({
    ...offer(over),
    acceptedCount: 1,
  });

  it("asks who books while nobody has said", () => {
    expect(courtCardKind(withPlayers(), participant(PLAYER), NOW)).toBe(
      "NOBODY",
    );
  });

  it("tells the booker it's on them and the others it's handled", () => {
    const claimed = withPlayers({ courtBookerId: PLAYER });
    expect(courtCardKind(claimed, participant(PLAYER), NOW)).toBe("YOU_BOOK");
    expect(courtCardKind(claimed, participant(AUTHOR), NOW)).toBe(
      "OTHER_BOOKS",
    );
  });

  it("shows the booked court, even after the game started", () => {
    expect(
      courtCardKind(
        withPlayers({ courtStatus: "BOOKED", startsAt: EARLIER }),
        participant(PLAYER),
        NOW,
      ),
    ).toBe("BOOKED");
  });

  it("shows nothing to an author still alone, outsiders, or late", () => {
    expect(
      courtCardKind({ ...offer(), acceptedCount: 0 }, participant(AUTHOR), NOW),
    ).toBeNull();
    expect(
      courtCardKind(withPlayers(), { id: OTHER, isParticipant: false }, NOW),
    ).toBeNull();
    expect(
      courtCardKind(
        withPlayers({ startsAt: EARLIER }),
        participant(PLAYER),
        NOW,
      ),
    ).toBeNull();
    expect(
      courtCardKind(
        withPlayers({ status: "CANCELLED" }),
        participant(PLAYER),
        NOW,
      ),
    ).toBeNull();
  });
});
