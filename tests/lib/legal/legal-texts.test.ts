import { describe, expect, it } from "vitest";

import { fillLegalTokens } from "@/lib/legal/operator";
import en from "@/messages/en.json";
import pl from "@/messages/pl.json";

// The Polish text is the binding one (both documents say so), so the English
// one has to mirror it section by section — a paragraph added to one
// language only would make the two versions say different things.
const documents = ["TermsPage", "PrivacyPage"] as const;

describe("legal texts", () => {
  for (const doc of documents) {
    it(`${doc}: en and pl have the same sections with the same number of paragraphs`, () => {
      const enSections = en[doc].sections as Record<string, { body: string[] }>;
      const plSections = pl[doc].sections as Record<string, { body: string[] }>;

      expect(Object.keys(enSections)).toEqual(Object.keys(plSections));
      const enLengths = Object.values(enSections).map((s) => s.body.length);
      const plLengths = Object.values(plSections).map((s) => s.body.length);
      expect(enLengths).toEqual(plLengths);
    });

    it(`${doc}: every {token} is one the page fills in`, () => {
      for (const messages of [en, pl]) {
        const text = JSON.stringify(messages[doc].sections);
        expect(fillLegalTokens(text)).not.toMatch(/\{[A-Za-z]+\}/);
      }
    });
  }
});
