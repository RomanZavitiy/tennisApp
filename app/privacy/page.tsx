import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { LegalDocument, type LegalSection } from "@/components/legal-document";
import { PageShell } from "@/components/page-shell";
import { CURRENT_CONSENT_VERSION } from "@/lib/legal/consent";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("PrivacyPage");
  return { title: t("title") };
}

// Privacy Policy (task 6.12). Public — reachable signed out, linked from the
// footer and from the onboarding/consent checkboxes — so visitors can read
// it before agreeing. Bump CURRENT_CONSENT_VERSION whenever this text changes.
export default async function PrivacyPage() {
  const t = await getTranslations("PrivacyPage");

  return (
    <PageShell width="prose">
      <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("revisedOn", { date: CURRENT_CONSENT_VERSION })}
      </p>
      <LegalDocument
        sections={t.raw("sections") as Record<string, LegalSection>}
      />
    </PageShell>
  );
}
