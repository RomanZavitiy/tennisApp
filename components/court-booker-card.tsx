"use client";

import { CircleCheck, Hand, Hourglass } from "lucide-react";
import { useTranslations } from "next-intl";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";

import {
  claimCourt,
  markCourtBooked,
  releaseCourt,
} from "@/app/offers/[id]/court-actions";
import { OfferActionButton } from "@/components/offer-action-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { COURT_DETAILS_MAX } from "@/lib/validation/court-details";

export type CourtBookerView =
  | { kind: "BOOKED"; bookerName: string | null; courtDetails: string | null }
  | { kind: "YOU_BOOK" }
  | { kind: "OTHER_BOOKS"; bookerName: string | null }
  | { kind: "NOBODY" };

// "Who books the court?" (booking hand-off, 2026-12-03), for the players of
// a game at a club booked through an outside system. Only one of them has
// to go there: the card asks who, tells the rest they needn't do anything,
// and lets the one booking note which court they got. The page decides
// which view applies (lib/offers/court-booker.ts); every button's action
// checks again.
export function CourtBookerCard({
  offerId,
  view,
  bookingLink,
}: {
  offerId: string;
  view: CourtBookerView;
  /** The club's booking link or phone, shown to the one booking. */
  bookingLink: ReactNode;
}) {
  const t = useTranslations("CourtBookerCard");

  if (view.kind === "BOOKED") {
    return (
      <Shell icon={<CircleCheck className="size-5 text-primary" />}>
        <p className="font-medium">
          {view.courtDetails
            ? t("bookedWithDetails", { details: view.courtDetails })
            : t("booked")}
        </p>
        {view.bookerName && (
          <p className="text-muted-foreground">
            {t("bookedBy", { name: view.bookerName })}
          </p>
        )}
      </Shell>
    );
  }

  if (view.kind === "OTHER_BOOKS") {
    return (
      <Shell icon={<Hourglass className="size-5 text-muted-foreground" />}>
        <p className="font-medium">
          {view.bookerName
            ? t("otherBooks", { name: view.bookerName })
            : t("otherBooksUnnamed")}
        </p>
        <p className="text-muted-foreground">{t("otherBooksHint")}</p>
      </Shell>
    );
  }

  if (view.kind === "NOBODY") {
    return (
      <Shell icon={<Hand className="size-5 text-primary" />}>
        <p className="font-medium">{t("whoBooks")}</p>
        <p className="text-muted-foreground">{t("whoBooksHint")}</p>
        <div className="pt-1">
          <OfferActionButton
            action={claimCourt.bind(null, offerId)}
            label={t("illBookIt")}
            pendingLabel={t("saving")}
          />
        </div>
      </Shell>
    );
  }

  return (
    <Shell icon={<Hand className="size-5 text-primary" />}>
      <p className="font-medium">{t("youBook")}</p>
      <p className="text-muted-foreground">{t("youBookHint")}</p>
      <div className="pt-1">{bookingLink}</div>
      <MarkBookedForm offerId={offerId} />
      <OfferActionButton
        action={releaseCourt.bind(null, offerId)}
        label={t("cantBookIt")}
        pendingLabel={t("saving")}
        variant="outline"
      />
    </Shell>
  );
}

function Shell({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="mt-4 flex gap-3 rounded-2xl border bg-card p-4 text-sm shadow-sm">
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div className="min-w-0 flex-1 space-y-2">{children}</div>
    </div>
  );
}

function MarkBookedForm({ offerId }: { offerId: string }) {
  const t = useTranslations("CourtBookerCard");
  const tAction = useTranslations("OfferActionButton");
  const [details, setDetails] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-2 border-t pt-3"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          try {
            const result = await markCourtBooked(offerId, details);
            setMessage(result.ok ? null : result.message);
          } catch (error) {
            // A redirect (the session ended) is Next's to handle.
            unstable_rethrow(error);
            setMessage(tAction("failed"));
          }
        });
      }}
    >
      <label htmlFor={`court-details-${offerId}`} className="block font-medium">
        {t("whichCourt")}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id={`court-details-${offerId}`}
          value={details}
          maxLength={COURT_DETAILS_MAX}
          placeholder={t("whichCourtPlaceholder")}
          onChange={(event) => {
            setDetails(event.target.value);
          }}
        />
        <Button type="submit" disabled={pending} className="shrink-0">
          {pending ? t("saving") : t("markBooked")}
        </Button>
      </div>
      {message && (
        <p role="alert" className="text-destructive">
          {message}
        </p>
      )}
    </form>
  );
}
