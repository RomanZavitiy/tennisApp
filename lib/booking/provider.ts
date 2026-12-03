// Booking hand-off (2026-12-03): most Kraków clubs are booked through one
// of a few shared systems, so a player who has an account there already
// can book at every one of those clubs. Naming the system on the button
// ("Book in tenis4U") tells them where they're going before they leave,
// and the count of clubs on it turns "another app" into "the app half of
// Kraków uses". Recognised by the booking URL's host only.

export type BookingProvider = {
  /** Stable key, also the host suffix the URL is matched on. */
  host: string;
  /** Brand name as the system writes it. */
  name: string;
};

export const BOOKING_PROVIDERS: readonly BookingProvider[] = [
  { host: "tenis4u.pl", name: "tenis4U" },
  { host: "twojtenis.pl", name: "Twój Tenis" },
  { host: "playtomic.io", name: "Playtomic" },
  { host: "padelmates.se", name: "Padel Mates" },
  { host: "kluby.org", name: "Kluby.org" },
];

/** The shared system a club's booking URL points at, or null (own site). */
export function bookingProviderOf(
  bookingUrl: string | null,
): BookingProvider | null {
  if (!bookingUrl) {
    return null;
  }
  let host: string;
  try {
    host = new URL(bookingUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
  return (
    BOOKING_PROVIDERS.find(
      (provider) =>
        host === provider.host || host.endsWith(`.${provider.host}`),
    ) ?? null
  );
}
