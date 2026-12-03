import { describe, expect, it } from "vitest";

import { courtDetailsSchema } from "@/lib/validation/court-details";

describe("courtDetailsSchema", () => {
  it("keeps a trimmed note", () => {
    expect(courtDetailsSchema.parse("  Kort 3, hala ")).toBe("Kort 3, hala");
  });

  it("turns missing or blank into null", () => {
    expect(courtDetailsSchema.parse(undefined)).toBeNull();
    expect(courtDetailsSchema.parse(null)).toBeNull();
    expect(courtDetailsSchema.parse("   ")).toBeNull();
  });

  it("refuses more than 80 characters and non-strings", () => {
    expect(courtDetailsSchema.safeParse("x".repeat(81)).success).toBe(false);
    expect(courtDetailsSchema.safeParse(3).success).toBe(false);
  });
});
