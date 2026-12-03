import { beforeEach, describe, expect, it, vi } from "vitest";

import { markOfferCourtBooked } from "@/lib/offers/mark-court-booked";

const AUTHOR = "author";
const PLAYER = "player";
const REQUESTER = "requester";
const STAFF = "staff";
const OFFER = "offer";

const {
  offerFindUnique,
  offerUpdate,
  joinFindMany,
  notify,
  postSystemMessage,
} = vi.hoisted(() => ({
  offerFindUnique: vi.fn(),
  offerUpdate: vi.fn(),
  joinFindMany: vi.fn(),
  notify: vi.fn(),
  postSystemMessage: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    sparringOffer: { findUnique: offerFindUnique, update: offerUpdate },
    offerJoin: { findMany: joinFindMany },
  },
}));
vi.mock("@/lib/notifications/notify", () => ({ notify }));
vi.mock("@/lib/messages/post-system-message", () => ({
  postSystemMessage,
  COURT_BOOKED_MESSAGE: "COURT_BOOKED",
}));
vi.mock("@/lib/analytics/posthog", () => ({ captureEvent: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  offerFindUnique.mockResolvedValue({
    courtStatus: "ANY",
    authorId: AUTHOR,
  });
  joinFindMany.mockResolvedValue([
    { id: "join-player", userId: PLAYER },
    { id: "join-requester", userId: REQUESTER },
  ]);
});

const notified = () => notify.mock.calls.map(([userId]) => userId as string);

describe("markOfferCourtBooked", () => {
  it("keeps who booked and which court, and tells everyone else", async () => {
    await markOfferCourtBooked(OFFER, PLAYER, { courtDetails: "Kort 3" });

    expect(offerUpdate).toHaveBeenCalledWith({
      where: { id: OFFER },
      data: {
        courtStatus: "BOOKED",
        courtBookerId: PLAYER,
        courtDetails: "Kort 3",
      },
    });
    // The author hears about it; the booker doesn't notify themselves.
    expect(notified().sort()).toEqual([AUTHOR, REQUESTER].sort());
    expect(postSystemMessage).toHaveBeenCalledTimes(2);
  });

  it("from the author, notifies the players as before", async () => {
    await markOfferCourtBooked(OFFER, AUTHOR, { courtDetails: null });

    expect(notified().sort()).toEqual([PLAYER, REQUESTER].sort());
  });

  it("from staff confirming a booking, works exactly as before (K.21)", async () => {
    await markOfferCourtBooked(OFFER, STAFF);

    expect(offerUpdate).toHaveBeenCalledWith({
      where: { id: OFFER },
      data: { courtStatus: "BOOKED" },
    });
    expect(notified().sort()).toEqual([PLAYER, REQUESTER].sort());
  });

  it("does nothing on a court that's already booked", async () => {
    offerFindUnique.mockResolvedValue({
      courtStatus: "BOOKED",
      authorId: AUTHOR,
    });

    await markOfferCourtBooked(OFFER, PLAYER, { courtDetails: null });

    expect(offerUpdate).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });
});
