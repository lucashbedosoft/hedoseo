import type { Metadata } from "next";
import type { BillingInterval } from "@/lib/billing/plans";
import { languageAlternatesEn } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/supabase/server";
import { PricingView } from "@/app/(pt)/precos/PricingView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "SEO tool plans and pricing",
  description:
    "Hedoseo plans: free to start, and from R$49 a month, ready-made fixes and AI prompts for every SEO issue. Monthly or annual, billed in Brazilian reais by card.",
  alternates: { canonical: "/en/pricing", languages: languageAlternatesEn("/en/pricing") },
};

/** Pricing page in English. Same body as /precos (see PricingView.tsx); prices in BRL, card only (no Pix). */
export default async function Pricing({ searchParams }: { searchParams: Promise<{ cycle?: string }> }) {
  const { user } = await getCurrentUser();
  // monthly by default, as in Portuguese; ?cycle=annual opens on annual
  const cycle: BillingInterval = (await searchParams).cycle === "annual" ? "year" : "month";
  return <PricingView lang="en" loggedIn={!!user} cycle={cycle} />;
}
