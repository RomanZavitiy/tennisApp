"use client";

import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

import { markCourtBooked } from "@/app/offers/[id]/court-actions";
import { BookingLink } from "@/components/booking-link";
import {
  CourtBookerCard,
  type CourtBookerView,
} from "@/components/court-booker-card";
import { OfferActionButton } from "@/components/offer-action-button";
import { buttonVariants } from "@/components/ui/button";
import type {
  BookingMode,
  CourtStatus,
  Sport,
} from "@/lib/generated/prisma/enums";
import { toKrakowLocal } from "@/lib/offers/krakow-time";
import { isBookingDuration } from "@/lib/validation/booking";

// The club link and booking CTA on an offer's page (tasks 3.13, 2.13, K.20).
// EXTERNAL_LINK: booking happens outside the app, so there's no server
// signal for "they clicked through and came back" — the "Booked the court?"
// banner shows the moment the link is clicked, author-only, unchanged by
// this slice. SPINBUDDY: the author instead gets a link straight into the
// grid (K.8), prefilled with this offer's own date and duration so the slot
// they already agreed to is a click away; requestBooking (K.21) stores the
// link back, and confirmBooking is what flips courtStatus this time, so
// there's no manual "mark as booked" banner here. The link also names the
// offer's sport (slice PD2), so a club with both opens on the right courts.
// Booking hand-off (2026-12-03), EXTERNAL_LINK only: the button names the
// outside system it opens, with how many of our clubs share it, and once
// someone has joined the game its players get CourtBookerCard ("who books
// the court?") instead of the author-only banner.
export function OfferBookingSection({
  offerId,
  sport,
  club,
  isAuthor,
  courtStatus,
  startsAt,
  durationMinutes,
  provider = null,
  courtView = null,
}: {
  offerId: string;
  sport: Sport;
  club: {
    id: string;
    name: string;
    bookingMode: BookingMode;
    bookingUrl: string | null;
    phone: string | null;
  };
  isAuthor: boolean;
  courtStatus: CourtStatus;
  startsAt: Date;
  durationMinutes: number;
  /** The shared booking system behind `club.bookingUrl`, if it is one. */
  provider?: { name: string; clubCount: number } | null;
  /** Null: no "who books" card for this viewer (see courtCardKind). */
  courtView?: CourtBookerView | null;
}) {
  const t = useTranslations("OfferBookingSection");
  const [clicked, setClicked] = useState(false);

  if (club.bookingMode === "SPINBUDDY") {
    const aboutClubLink = (
      <Link href={`/clubs/${club.id}`} className="hover:underline">
        {t("aboutClub", { name: club.name })}
      </Link>
    );
    if (!isAuthor) {
      return <div className="mt-3 text-sm">{aboutClubLink}</div>;
    }

    // Capped at the grid's own max — an offer can run longer (180 min, K5)
    // than a single booking request can.
    const duration = isBookingDuration(durationMinutes) ? durationMinutes : 120;
    const bookHref = `/clubs/${club.id}/book?${new URLSearchParams({
      date: toKrakowLocal(startsAt).slice(0, 10),
      duration: String(duration),
      offerId,
      sport,
    }).toString()}`;

    return (
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        {aboutClubLink}
        {courtStatus === "BOOKED" ? (
          <span className="text-muted-foreground">{t("courtBooked")}</span>
        ) : (
          <Link
            href={bookHref}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {t("bookACourtForThisGame")}
          </Link>
        )}
      </div>
    );
  }

  const bookingLink = (
    <BookingLink
      clubId={club.id}
      offerId={offerId}
      bookingUrl={club.bookingUrl}
      phone={club.phone}
      className={buttonVariants({
        variant: courtView?.kind === "YOU_BOOK" ? "default" : "outline",
        size: "sm",
      })}
      urlLabel={
        <>
          {provider
            ? t("bookInProvider", { provider: provider.name })
            : t("bookOnClubSite")}
          <ExternalLink aria-hidden className="size-3.5" />
        </>
      }
      phoneLabel={t("callToBook")}
      onClick={() => {
        setClicked(true);
      }}
    />
  );

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Link href={`/clubs/${club.id}`} className="hover:underline">
          {t("aboutClub", { name: club.name })}
        </Link>
        {/* The one booking gets the link inside their card instead, and
            once the court is booked the game's players have no use for it. */}
        {courtView?.kind !== "YOU_BOOK" &&
          courtView?.kind !== "BOOKED" &&
          bookingLink}
      </div>
      {provider && club.bookingUrl && courtView?.kind !== "BOOKED" && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t("providerHint", {
            provider: provider.name,
            count: provider.clubCount,
          })}
        </p>
      )}
      {courtView && (
        <CourtBookerCard
          offerId={offerId}
          view={courtView}
          bookingLink={bookingLink}
        />
      )}
      {!courtView && isAuthor && courtStatus !== "BOOKED" && clicked && (
        <div className="mt-3 space-y-2 rounded-2xl border bg-card p-3 text-sm shadow-sm">
          <p>{t("bookedTheCourt")}</p>
          <OfferActionButton
            action={markCourtBooked.bind(null, offerId)}
            label={t("markAsBooked")}
            pendingLabel={t("marking")}
          />
        </div>
      )}
    </div>
  );
}
