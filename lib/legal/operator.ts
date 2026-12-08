// Who runs SpinBuddy, as named in /terms and /privacy (tasks 6.11, 6.12).
// RODO art. 13 and the e-services act both require the operator's identity
// and address on these pages, so the legal texts read them from here
// instead of repeating them in every message file. Changing any of these
// values doesn't need a new consent version — they're contact details, not
// terms.
export const LEGAL_OPERATOR = {
  name: "[IMIĘ I NAZWISKO / NAZWA FIRMY]",
  address: "[ADRES DO DORĘCZEŃ]",
  contactEmail: "spinbuddy.app@gmail.com",
  siteUrl: "https://spinbuddy.pl",
} as const;

/** Fills the {operatorName}-style tokens the legal texts use. */
export function fillLegalTokens(text: string): string {
  return text
    .replaceAll("{operatorName}", LEGAL_OPERATOR.name)
    .replaceAll("{operatorAddress}", LEGAL_OPERATOR.address)
    .replaceAll("{contactEmail}", LEGAL_OPERATOR.contactEmail)
    .replaceAll("{siteUrl}", LEGAL_OPERATOR.siteUrl);
}
