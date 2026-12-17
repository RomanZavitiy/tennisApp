import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

// The logo (Grass redesign, 2026-12-17): a typeset wordmark instead of the
// old lime image — a ball in the primary green and the site name in the
// heading face, lowercase. Built from theme tokens, so it follows light and
// dark mode on its own. With an empty `alt` it is decorative (the footer):
// hidden from assistive tech, as the image used to be.
export function SiteLogo({
  alt,
  className,
}: {
  alt: string;
  className?: string;
}) {
  const t = useTranslations("Metadata");

  return (
    <span
      aria-hidden={alt === "" ? true : undefined}
      className={cn(
        "inline-flex items-center gap-2 font-heading text-[1.375rem] leading-none font-bold tracking-[-0.03em] text-foreground lowercase",
        className,
      )}
    >
      <svg aria-hidden viewBox="0 0 32 32" className="size-7 shrink-0">
        <circle cx="16" cy="16" r="15" className="fill-primary" />
        <path
          d="M5 6.5c5.5 4.5 5.5 14.5 0 19M27 6.5c-5.5 4.5-5.5 14.5 0 19"
          fill="none"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="stroke-primary-foreground"
        />
      </svg>
      {t("siteName")}
    </span>
  );
}
