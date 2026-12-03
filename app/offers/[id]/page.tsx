import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { PageShell } from "@/components/page-shell";
import { requestToJoin, withdrawJoin } from "@/app/offers/[id]/actions";
import { acceptInvite, declineInvite } from "@/app/offers/[id]/invite-actions";
import { reportOffer } from "@/app/offers/[id]/report-actions";
import { JoinThread } from "@/components/join-thread";
import { MarkMeaningfulAction } from "@/components/mark-meaningful-action";
import { MarkNotificationsRead } from "@/components/mark-notifications-read";
import { OfferActionButton } from "@/components/offer-action-button";
import { AuthorView } from "@/components/offer-author-view";
import { OfferBookingSection } from "@/components/offer-booking-section";
import { PlayerLink } from "@/components/player-link";
import { ReportButton } from "@/components/report-button";
import { DoublesResultSection } from "@/components/doubles-result-section";
import { ResultSection } from "@/components/result-section";
import { ShareOfferButton } from "@/components/share-offer-button";
import { buttonVariants } from "@/components/ui/button";
import { WaitlistSection } from "@/components/waitlist-section";
import { getCurrentUser } from "@/lib/auth/require-user";
import { bookingProviderInfo } from "@/lib/booking/provider-clubs";
import { courtBookerOf, courtCardKind } from "@/lib/offers/court-booker";
import type { CourtBookerView } from "@/components/court-booker-card";
import { joinRefusal } from "@/lib/offers/join-rules";
import { waitlistJoinRefusal } from "@/lib/offers/waitlist-rules";
import { formatKrakowTimeRange } from "@/lib/offers/krakow-time";
import { getInviteToken, inviteLinkIsValid } from "@/lib/offers/invite-link";
import { getOfferCandidates } from "@/lib/offers/offer-candidates";
import { joinByInviteLink } from "@/app/offers/[id]/invite-link-actions";
import { countFavorites } from "@/lib/players/favorites";
import { getOfferDetails, type OfferDetails } from "@/lib/offers/offer-details";
import { getDoublesGameView } from "@/lib/offers/doubles-details";
import {
  formatLabel,
  levelLabel,
  offerShareTitle,
  placeLabel,
  spotsLabel,
} from "@/lib/offers/offer-labels";
import { DISTRICT_LABELS } from "@/lib/profile/options";

// An offer's page (task 3.13), public. A guest sees the details and a sign-in
// link; a player sees their request and what they can do with it; the
// author sees the requests with accept/decline and the free places. Which
// buttons appear is only a convenience — every action checks again (3.11,
// 3.12).

// Typed by hand, like /players/[id]: generated PageProps need `next typegen`.
type OfferPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; invite?: string }>;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const t = await getTranslations("OfferPage");
  // Public data only — no viewer, same as a guest would see (task Q.4). A
  // bad id or a deleted offer falls back to the generic title; the page
  // itself calls notFound() separately.
  const details = await getOfferDetails((await params).id, null);
  if (!details) {
    return { title: t("title") };
  }
  const { offer } = details;
  const tOfferLabels = await getTranslations("OfferLabels");
  const format = await getFormatter();
  const title = offerShareTitle(t, tOfferLabels, format, offer);
  const description = t("ogDescription", {
    title,
    author: offer.author.name ?? t("defaultAuthorName"),
  });
  return {
    title,
    description,
    openGraph: { title, description },
    twitter: { title, description },
    // Slice PD3: a private game is for people who were given its link.
    ...(offer.visibility === "PRIVATE"
      ? { robots: { index: false, follow: false } }
      : {}),
  };
}

export default async function OfferPage({
  params,
  searchParams,
}: OfferPageProps) {
  // Requests change the page all the time; never serve a cached one.
  await connection();
  const { id } = await params;
  // createOffer (3.4) redirects here with ?created=1 — "the first offer
  // created" (task 5.15), flagged client-side below.
  // ?invite=<token> is the game's invite link (slice PD3, task PD3.3).
  const { created, invite } = await searchParams;
  const viewer = await getCurrentUser();
  const details = await getOfferDetails(id, viewer?.id ?? null);
  if (!details) {
    notFound();
  }
  const { offer } = details;
  const started = offer.startsAt <= new Date();
  // "Кого запросити" (task S2.2): only for the author, only while OPEN.
  const candidates =
    details.isAuthor &&
    offer.status === "OPEN" &&
    // A private game (slice PD3) is filled by its link, not by suggestions.
    offer.visibility === "PUBLIC"
      ? await getOfferCandidates(offer.id)
      : [];

  // PD3.3. The author sees their own link; anyone else who came through a
  // link that is still the current one gets "Take the place" instead of
  // "Ask to join". The token itself is only ever sent to the author.
  const inviteToken = details.isAuthor ? await getInviteToken(offer.id) : null;
  const linkToken =
    !details.isAuthor &&
    invite !== undefined &&
    (await inviteLinkIsValid(offer.id, invite))
      ? invite
      : undefined;
  const loginNext = linkToken
    ? `/offers/${offer.id}?invite=${linkToken}`
    : `/offers/${offer.id}`;

  // PD3.4: "Invite my favourites" is only worth showing to an author who
  // has some.
  const hasFavorites =
    details.isAuthor && viewer ? (await countFavorites(viewer.id)) > 0 : false;

  // Slice PD4: a doubles game's result, for the people who played it.
  const doublesGame =
    viewer && offer.format === "DOUBLES" && started
      ? await getDoublesGameView(offer.id, viewer.id)
      : null;

  // Booking hand-off (2026-12-03): which outside system the club's link
  // opens, and the "who books the court?" card for the game's players.
  const provider =
    offer.club?.bookingMode === "EXTERNAL_LINK"
      ? await bookingProviderInfo(offer.club.bookingUrl)
      : null;
  const courtView =
    offer.club?.bookingMode === "EXTERNAL_LINK" && viewer
      ? courtBookerViewFor(details, viewer.id)
      : null;

  const t = await getTranslations("OfferPage");
  const tOfferLabels = await getTranslations("OfferLabels");
  const tSurface = await getTranslations("Surface");
  const tCourtStatus = await getTranslations("CourtStatus");
  const format = await getFormatter();

  const facts = [
    {
      label: t("whereLabel"),
      value: placeLabel(
        offer,
        offer.district ? DISTRICT_LABELS[offer.district] : null,
      ),
    },
    {
      label: t("levelLabel"),
      value: levelLabel(
        tOfferLabels,
        offer.ntrpMin,
        offer.ntrpMax,
        offer.sport,
      ),
    },
    ...(offer.matchGender !== "ANY"
      ? [
          {
            label: t("matchGenderLabel"),
            value: tOfferLabels(`matchGender.${offer.matchGender}`),
          },
        ]
      : []),
    ...(offer.surface
      ? [{ label: t("surfaceLabel"), value: tSurface(offer.surface) }]
      : []),
    { label: t("courtLabel"), value: tCourtStatus(offer.courtStatus) },
  ];

  return (
    <PageShell width="content">
      {created === "1" && <MarkMeaningfulAction />}
      {/* Opening the offer is reading what its notifications said (K2b). */}
      {viewer && <MarkNotificationsRead offerId={offer.id} />}
      {/* Two cards on desktop (redesign): the offer itself, and what the
          viewer can do about it. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start">
        <div className="surface p-6 sm:p-8">
          <p className="text-sm text-muted-foreground">
            {formatLabel(tOfferLabels, offer)}
            {offer.visibility === "PRIVATE" && ` · ${t("privateGame")}`}
          </p>
          <div className="flex items-start justify-between gap-3">
            <h1 className="mt-1 text-3xl font-bold tracking-tight">
              <time dateTime={offer.startsAt.toISOString()}>
                {formatKrakowTimeRange(
                  format,
                  offer.startsAt,
                  offer.durationMinutes,
                )}
              </time>
            </h1>
            <ShareOfferButton
              title={offerShareTitle(t, tOfferLabels, format, offer)}
            />
          </div>
          <p className="mt-2 font-medium text-primary">
            {offer.status === "CANCELLED"
              ? t("statusCancelled")
              : started
                ? t("statusStarted")
                : spotsLabel(tOfferLabels, details.spotsLeft)}
          </p>

          <dl className="mt-6 space-y-3">
            {facts.map((fact) => (
              <div key={fact.label} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{fact.label}</dt>
                <dd className="text-right font-medium">{fact.value}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{t("postedBy")}</dt>
              <dd className="text-right font-medium">
                <PlayerLink player={offer.author} sport={offer.sport} />
              </dd>
            </div>
          </dl>
          {offer.club && (
            <OfferBookingSection
              offerId={offer.id}
              sport={offer.sport}
              club={offer.club}
              isAuthor={details.isAuthor}
              courtStatus={offer.courtStatus}
              startsAt={offer.startsAt}
              durationMinutes={offer.durationMinutes}
              provider={provider}
              courtView={courtView}
            />
          )}
          {offer.comment && (
            <p className="mt-6 whitespace-pre-line">{offer.comment}</p>
          )}
        </div>
        <div className="surface p-6 sm:p-8">
          <section>
            {!viewer ? (
              <Link
                href={`/login?next=${encodeURIComponent(loginNext)}`}
                className={buttonVariants()}
              >
                {t("signInToJoin")}
              </Link>
            ) : details.isAuthor ? (
              <AuthorView
                details={details}
                started={started}
                viewerId={viewer.id}
                candidates={candidates}
                hasFavorites={hasFavorites}
                inviteToken={inviteToken}
              />
            ) : (
              <PlayerView
                details={details}
                viewerId={viewer.id}
                inviteLinkToken={linkToken}
              />
            )}
            {viewer && doublesGame && (
              <DoublesResultSection
                offerId={offer.id}
                viewerId={viewer.id}
                game={doublesGame}
              />
            )}
          </section>
          {viewer && !details.isAuthor && (
            <section className="mt-6">
              <ReportButton
                action={reportOffer.bind(null, offer.id)}
                label={t("reportThisOffer")}
              />
            </section>
          )}
        </div>
      </div>
    </PageShell>
  );
}

function courtBookerViewFor(
  details: OfferDetails,
  viewerId: string,
): CourtBookerView | null {
  const { offer } = details;
  const state = {
    status: offer.status,
    startsAt: offer.startsAt,
    authorId: offer.author.id,
    courtStatus: offer.courtStatus,
    courtBookerId: offer.courtBookerId,
  };
  const kind = courtCardKind(
    { ...state, acceptedCount: details.acceptedCount },
    { id: viewerId, isParticipant: details.isParticipant },
    new Date(),
  );
  const bookerId = courtBookerOf(state);
  const bookerName =
    offer.courtBooker?.name ??
    (bookerId === offer.author.id ? offer.author.name : null);
  switch (kind) {
    case null:
      return null;
    case "BOOKED":
      return { kind, bookerName, courtDetails: offer.courtDetails };
    case "OTHER_BOOKS":
      return { kind, bookerName };
    default:
      return { kind };
  }
}

function PlayerView({
  details,
  viewerId,
  inviteLinkToken,
}: {
  details: OfferDetails;
  viewerId: string;
  /** PD3.3: set when the viewer opened the game's current invite link. */
  inviteLinkToken?: string | undefined;
}) {
  const t = useTranslations("OfferPage");
  const tJoinRefusal = useTranslations("JoinRefusal");
  const { offer, viewerJoin, viewerInvite } = details;

  if (viewerJoin?.status === "REQUESTED" || viewerJoin?.status === "ACCEPTED") {
    return (
      <div className="space-y-3">
        <p className="font-medium">
          {offer.status === "CANCELLED"
            ? t("authorCancelled")
            : viewerJoin.status === "ACCEPTED"
              ? t("youAreIn")
              : t("requestSent")}
        </p>
        {offer.status !== "CANCELLED" && offer.startsAt > new Date() && (
          <OfferActionButton
            action={withdrawJoin.bind(null, viewerJoin.id)}
            label={t("withdraw")}
            pendingLabel={t("withdrawing")}
            variant="outline"
          />
        )}
        <JoinThread
          offerJoinId={viewerJoin.id}
          viewerId={viewerId}
          senderNames={{
            [offer.author.id]: offer.author.name ?? t("defaultAuthorName"),
          }}
          defaultOpen
        />
        {viewerJoin.status === "ACCEPTED" && (
          <ResultSection
            join={viewerJoin}
            offer={offer}
            party="PLAYER"
            opponentName={offer.author.name ?? t("theAuthor")}
          />
        )}
      </div>
    );
  }

  // S1.3's "you were invited" banner: shown instead of "ask to join" while
  // the invite is still pending, on an offer that can still take players.
  if (
    viewerInvite?.status === "PENDING" &&
    offer.status === "OPEN" &&
    offer.startsAt > new Date()
  ) {
    return (
      <div className="space-y-3">
        <p className="font-medium">
          {t("invitedToJoin", {
            author: offer.author.name ?? t("defaultAuthorName"),
          })}
        </p>
        <div className="flex gap-2">
          <OfferActionButton
            action={acceptInvite.bind(null, viewerInvite.id)}
            label={t("acceptInvite")}
            pendingLabel={t("accepting")}
            trackMeaningfulAction
          />
          <OfferActionButton
            action={declineInvite.bind(null, viewerInvite.id)}
            label={t("declineInvite")}
            pendingLabel={t("declining")}
            variant="outline"
          />
        </div>
      </div>
    );
  }

  // PD3.3: the link is the author's "yes" — a free place is taken at once,
  // no request to wait on. joinByInviteLink re-checks everything.
  if (
    inviteLinkToken &&
    offer.status === "OPEN" &&
    offer.startsAt > new Date() &&
    details.spotsLeft > 0 &&
    details.viewerFitsGender &&
    viewerJoin?.status !== "DECLINED"
  ) {
    return (
      <div className="space-y-3">
        <p className="font-medium">
          {t("invitedByLink", {
            author: offer.author.name ?? t("defaultAuthorName"),
          })}
        </p>
        <OfferActionButton
          action={joinByInviteLink.bind(null, offer.id, inviteLinkToken)}
          label={t("takeThePlace")}
          pendingLabel={t("accepting")}
          trackMeaningfulAction
        />
      </div>
    );
  }

  // T.2: a FULL offer takes no new direct requests, but a line to join
  // instead — joinRefusal below would just say "no longer taking players".
  if (offer.status === "FULL" && offer.startsAt > new Date()) {
    return (
      <WaitlistSection
        offerId={offer.id}
        position={details.viewerWaitlistPosition}
        refusal={waitlistJoinRefusal({
          offer: { ...offer, authorId: offer.author.id },
          playerId: viewerId,
          existingJoin: viewerJoin,
          alreadyWaitlisted: details.viewerWaitlistPosition !== null,
          now: new Date(),
          fitsGender: details.viewerFitsGender,
        })}
      />
    );
  }

  const refusal = joinRefusal({
    offer: { ...offer, authorId: offer.author.id },
    playerId: viewerId,
    existing: viewerJoin,
    now: new Date(),
    fitsGender: details.viewerFitsGender,
  });
  if (refusal) {
    return <p className="text-muted-foreground">{tJoinRefusal(refusal)}</p>;
  }
  return (
    <OfferActionButton
      action={requestToJoin.bind(null, offer.id)}
      label={t("askToJoin")}
      pendingLabel={t("sending")}
      trackMeaningfulAction
    />
  );
}
