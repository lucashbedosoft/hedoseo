import type { Metadata } from "next";
import { PLANS, type BillingInterval } from "@/lib/billing/plans";
import { languageAlternatesEn, toUSD } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { getCurrentUser } from "@/lib/supabase/server";
import { PricingView } from "@/app/(pt)/precos/PricingView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "SEO tool plans and pricing",
  description:
    `Hedoseo plans: free to start, and from $${toUSD(PLANS.starter.priceBRL)} a month, ready-made fixes and AI prompts for every SEO issue. Monthly or annual, by card.`,
  alternates: { canonical: "/en/pricing", languages: languageAlternatesEn("/en/pricing") },
  openGraph: { ...ogBase("en"), url: "/en/pricing", title: "Plans and pricing | Hedoseo" },
};

/** Pricing page in English. Same body as /precos (see PricingView.tsx); prices shown in USD, billed in BRL through Kiwify. */
export default async function Pricing({ searchParams }: { searchParams: Promise<{ cycle?: string }> }) {
  const { user } = await getCurrentUser();
  // monthly by default, as in Portuguese; ?cycle=annual opens on annual
  const cycle: BillingInterval = (await searchParams).cycle === "annual" ? "year" : "month";
  return <PricingView lang="en" loggedIn={!!user} cycle={cycle} email={user?.email ?? null} />;
}
