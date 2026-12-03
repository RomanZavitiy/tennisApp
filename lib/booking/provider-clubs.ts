import {
  bookingProviderOf,
  type BookingProvider,
} from "@/lib/booking/provider";
import { db } from "@/lib/db";

export type BookingProviderInfo = BookingProvider & {
  /** Clubs in the app booked through this same system (this one included). */
  clubCount: number;
};

/**
 * The shared booking system behind a club's link, with how many of our
 * clubs use it — for "one tenis4U account works at 12 clubs". Null for a
 * club's own booking page. Counts only clubs whose link is the one shown
 * (EXTERNAL_LINK), the same thing a player would be sent to.
 */
export async function bookingProviderInfo(
  bookingUrl: string | null,
): Promise<BookingProviderInfo | null> {
  const provider = bookingProviderOf(bookingUrl);
  if (!provider) {
    return null;
  }
  const clubCount = await db.club.count({
    where: {
      bookingMode: "EXTERNAL_LINK",
      bookingUrl: { contains: provider.host, mode: "insensitive" },
    },
  });
  return { ...provider, clubCount };
}
