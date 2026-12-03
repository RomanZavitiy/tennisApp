import { describe, expect, it } from "vitest";

import { bookingProviderOf } from "@/lib/booking/provider";

describe("bookingProviderOf", () => {
  it("recognises the shared systems by host, subdomains included", () => {
    expect(bookingProviderOf("https://app.tenis4u.pl/court/104")?.name).toBe(
      "tenis4U",
    );
    expect(
      bookingProviderOf(
        "https://app.twojtenis.pl/#/clubs/143a79c9-56d6-4c09-b84d-3d992aa690b5?tab=bookings",
      )?.name,
    ).toBe("Twój Tenis");
    expect(
      bookingProviderOf("https://padelmates.se/club/ahojpadel")?.name,
    ).toBe("Padel Mates");
  });

  it("is null for a club's own site, no link, or a broken one", () => {
    expect(bookingProviderOf("https://www.cascada.com.pl/rezerwacje/")).toBe(
      null,
    );
    expect(bookingProviderOf(null)).toBeNull();
    expect(bookingProviderOf("not a url")).toBeNull();
  });

  it("doesn't match a host that only ends in the same letters", () => {
    expect(bookingProviderOf("https://nottenis4u.pl/court/1")).toBeNull();
  });
});
