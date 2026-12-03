import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  claimCourt,
  markCourtBooked,
  releaseCourt,
} from "@/app/offers/[id]/court-actions";

// Session and database are replaced: what's under test is who may change
// the court question, which write happens, and what a refusal reveals. The
// rules themselves are tests/lib/offers/court-booker.test.ts.
const AUTHOR = "22222222-2222-4222-8222-222222222222";
const PLAYER = "77777777-7777-4777-8777-777777777777";
const OUTSIDER = "99999999-9999-4999-8999-999999999999";
const OFFER = "44444444-4444-4444-8444-444444444444";
const NOT_FOUND = "This offer doesn't exist.";
const CHANGED =
  "Someone just changed who's booking the court. Refresh to see the latest.";

const {
  requireOnboardedUser,
  offerFindUnique,
  offerUpdateMany,
  joinCount,
  markOfferCourtBooked,
} = vi.hoisted(() => ({
  requireOnboardedUser: vi.fn(),
  offerFindUnique: vi.fn(),
  offerUpdateMany: vi.fn(),
  joinCount: vi.fn(),
  markOfferCourtBooked: vi.fn(),
}));

vi.mock("@/lib/auth/require-onboarded-user", () => ({ requireOnboardedUser }));
vi.mock("@/lib/db", () => ({
  db: {
    sparringOffer: { findUnique: offerFindUnique, updateMany: offerUpdateMany },
    offerJoin: { count: joinCount },
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// Its writes and notifications are tests/lib/offers/mark-court-booked.test.ts.
vi.mock("@/lib/offers/mark-court-booked", () => ({ markOfferCourtBooked }));

function offerRow(over: Record<string, unknown> = {}) {
  return {
    status: "FULL",
    startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    authorId: AUTHOR,
    courtStatus: "ANY",
    courtBookerId: null,
    ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  requireOnboardedUser.mockResolvedValue({ id: PLAYER });
  offerFindUnique.mockResolvedValue(offerRow());
  // PLAYER holds an accepted place; OUTSIDER doesn't.
  joinCount.mockImplementation(({ where }: { where: { userId: string } }) =>
    Promise.resolve(where.userId === PLAYER ? 1 : 0),
  );
  offerUpdateMany.mockResolvedValue({ count: 1 });
});

describe("claimCourt", () => {
  it("records the player as the one booking, only if still unclaimed", async () => {
    await expect(claimCourt(OFFER)).resolves.toEqual({ ok: true });

    expect(joinCount).toHaveBeenCalledWith({
      where: { offerId: OFFER, userId: PLAYER, status: "ACCEPTED" },
    });
    expect(offerUpdateMany).toHaveBeenCalledWith({
      where: { id: OFFER, courtStatus: "ANY", courtBookerId: null },
      data: { courtBookerId: PLAYER },
    });
  });

  it("loses the race gracefully when someone claimed it first", async () => {
    offerUpdateMany.mockResolvedValue({ count: 0 });

    await expect(claimCourt(OFFER)).resolves.toEqual({
      ok: false,
      message: CHANGED,
    });
  });

  it("refuses a player when someone is already booking", async () => {
    offerFindUnique.mockResolvedValue(offerRow({ courtStatus: "WILL_BOOK" }));

    await expect(claimCourt(OFFER)).resolves.toEqual({
      ok: false,
      message: CHANGED,
    });
    expect(offerUpdateMany).not.toHaveBeenCalled();
  });

  it("tells someone outside the game nothing about it", async () => {
    requireOnboardedUser.mockResolvedValue({ id: OUTSIDER });

    await expect(claimCourt(OFFER)).resolves.toEqual({
      ok: false,
      message: NOT_FOUND,
    });
    expect(offerUpdateMany).not.toHaveBeenCalled();
  });

  it("treats a bad id as a missing offer", async () => {
    await expect(claimCourt("nope")).resolves.toEqual({
      ok: false,
      message: NOT_FOUND,
    });
    expect(offerFindUnique).not.toHaveBeenCalled();
  });

  it("refuses a request without a session", async () => {
    requireOnboardedUser.mockRejectedValue(new Error("NEXT_REDIRECT"));

    await expect(claimCourt(OFFER)).rejects.toThrow("NEXT_REDIRECT");
    expect(offerUpdateMany).not.toHaveBeenCalled();
  });
});

describe("releaseCourt", () => {
  it("hands the court back to nobody", async () => {
    offerFindUnique.mockResolvedValue(offerRow({ courtBookerId: PLAYER }));

    await expect(releaseCourt(OFFER)).resolves.toEqual({ ok: true });
    expect(offerUpdateMany).toHaveBeenCalledWith({
      where: { id: OFFER, courtStatus: { not: "BOOKED" } },
      data: { courtBookerId: null, courtStatus: "ANY" },
    });
  });

  it("lets the WILL_BOOK author step back too", async () => {
    requireOnboardedUser.mockResolvedValue({ id: AUTHOR });
    offerFindUnique.mockResolvedValue(offerRow({ courtStatus: "WILL_BOOK" }));

    await expect(releaseCourt(OFFER)).resolves.toEqual({ ok: true });
  });

  it("refuses anyone who isn't the one booking", async () => {
    offerFindUnique.mockResolvedValue(offerRow({ courtBookerId: AUTHOR }));

    await expect(releaseCourt(OFFER)).resolves.toEqual({
      ok: false,
      message: CHANGED,
    });
    expect(offerUpdateMany).not.toHaveBeenCalled();
  });
});

describe("markCourtBooked", () => {
  it("lets the player booking it mark it, with the court they got", async () => {
    offerFindUnique.mockResolvedValue(offerRow({ courtBookerId: PLAYER }));

    await expect(markCourtBooked(OFFER, "  Kort 3, hala ")).resolves.toEqual({
      ok: true,
    });
    expect(markOfferCourtBooked).toHaveBeenCalledWith(OFFER, PLAYER, {
      courtDetails: "Kort 3, hala",
    });
  });

  it("still lets the author mark it with no note (task 2.13)", async () => {
    requireOnboardedUser.mockResolvedValue({ id: AUTHOR });
    offerFindUnique.mockResolvedValue(offerRow({ courtStatus: "WILL_BOOK" }));

    await expect(markCourtBooked(OFFER)).resolves.toEqual({ ok: true });
    expect(markOfferCourtBooked).toHaveBeenCalledWith(OFFER, AUTHOR, {
      courtDetails: null,
    });
  });

  it("does nothing when the court is already booked", async () => {
    offerFindUnique.mockResolvedValue(offerRow({ courtStatus: "BOOKED" }));

    await expect(markCourtBooked(OFFER)).resolves.toEqual({ ok: true });
    expect(markOfferCourtBooked).not.toHaveBeenCalled();
  });

  it("refuses a player who isn't the one booking", async () => {
    offerFindUnique.mockResolvedValue(offerRow({ courtStatus: "WILL_BOOK" }));

    await expect(markCourtBooked(OFFER)).resolves.toEqual({
      ok: false,
      message: CHANGED,
    });
    expect(markOfferCourtBooked).not.toHaveBeenCalled();
  });

  it("refuses an over-long note without writing", async () => {
    offerFindUnique.mockResolvedValue(offerRow({ courtBookerId: PLAYER }));

    await expect(markCourtBooked(OFFER, "x".repeat(81))).resolves.toEqual({
      ok: false,
      message: "Keep the court note under 80 characters.",
    });
    expect(markOfferCourtBooked).not.toHaveBeenCalled();
  });

  it("treats a missing offer as missing", async () => {
    offerFindUnique.mockResolvedValue(null);

    await expect(markCourtBooked(OFFER)).resolves.toEqual({
      ok: false,
      message: NOT_FOUND,
    });
  });
});
