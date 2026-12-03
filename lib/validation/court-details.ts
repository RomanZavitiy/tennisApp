import { z } from "zod";

/** Longest note on which court was booked (sparring_offers.court_details). */
export const COURT_DETAILS_MAX = 80;

/**
 * What a player notes when marking the court booked ("Kort 3, hala").
 * Optional: missing or blank becomes null; trimmed; at most 80 characters.
 */
export const courtDetailsSchema = z
  .string()
  .trim()
  .max(COURT_DETAILS_MAX)
  .optional()
  .nullable()
  .transform((value) => (value ? value : null));
