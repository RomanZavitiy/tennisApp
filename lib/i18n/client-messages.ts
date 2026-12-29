// The only translations sent to the browser (traffic hardening, 2026-12-29).
// The root layout used to hand NextIntlClientProvider the whole catalog, so
// every page's HTML carried ~80 KB of text that server components had
// already rendered — most of a page's weight, and what a crawler ate the
// hosting quota with. Server components don't need this list: they read the
// full catalog through i18n/request.ts.
//
// A component that runs in the browser and calls useTranslations("X") needs
// "X" here. tests/lib/i18n/client-messages.test.ts walks the imports of every
// "use client" file and fails when one is missing or no longer used.
export const CLIENT_NAMESPACES = [
  "AdminActionForm",
  "AvatarUpload",
  "BirthDateSelect",
  "BlockPlayerButton",
  "BlockedPlayersList",
  "BrandPanel",
  "ClubList",
  "ClubMap",
  "ClubSubmissionForm",
  "ClubsView",
  "CourtBookerCard",
  "CourtStatus",
  "DateTimePicker",
  "DiscoverableToggle",
  "DoublesResult",
  "ErrorPage",
  "ExportDataPage",
  "FavoritePlayerButton",
  "FavoritePlayersList",
  "FeedbackTag",
  "FollowClubButton",
  "Gender",
  "GoogleSignInButton",
  "InviteFavoritesButton",
  "InviteLinkSection",
  "InvitePlayerButton",
  "LanguageSwitcher",
  "LevelSignal",
  "LoginForm",
  "MessageThread",
  "MobileNav",
  "NotificationBell",
  "NotificationSettingsForm",
  "OfferActionButton",
  "OfferBookingSection",
  "OfferCard",
  "OfferFilters",
  "OfferForm",
  "OfferLabels",
  "PadelProfileForm",
  "PadelSide",
  "PlayPreferencesForm",
  "PlayerAvatar",
  "PostIntentForm",
  "ProfileForm",
  "PushSubscribeControl",
  "PushSubscribePrompt",
  "RateOpponentButton",
  "RateOpponentForm",
  "Reliability",
  "ReportButton",
  "ReportForm",
  "ReportReason",
  "ResultForm",
  "ShareOfferButton",
  "Sheet",
  "SportSwitcher",
  "Surface",
  "SystemMessages",
  "ThemeSwitcher",
  "UnsubscribeButton",
  "Validation",
  "Weekday",
] as const;

/** The part of a catalog the browser needs. */
export function clientMessages<T extends Record<string, unknown>>(
  messages: T,
): Partial<T> {
  const wanted = new Set<string>(CLIENT_NAMESPACES);
  return Object.fromEntries(
    Object.entries(messages).filter(([namespace]) => wanted.has(namespace)),
  ) as Partial<T>;
}
