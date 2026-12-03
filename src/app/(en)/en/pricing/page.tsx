import type { Metadata } from "next";
import { PLANS } from "@/lib/billing/plans";
import { languageAlternatesEn, toUSD } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { PricingView } from "@/app/(pt)/precos/PricingView";

export const metadata: Metadata = {
  title: "SEO tool plans and pricing",
  description: `Hedoseo pricing: free to start, and from $${toUSD(PLANS.starter.priceBRL)} a month, ready-made fixes and AI prompts for every SEO issue. Monthly or annual, by card, with 7 days to cancel for a refund.`,
  alternates: { canonical: "/en/pricing", languages: languageAlternatesEn("/en/pricing") },
  openGraph: { ...ogBase("en"), url: "/en/pricing", title: "Plans and pricing | Hedoseo" },
};

/**
 * Pricing page in English. Same body as /precos (see PricingView.tsx); prices shown in USD, billed in BRL
 * through Kiwify. Static: the cycle (?cycle=annual), login and checkout email are resolved in the browser.
 */
export default function Pricing() {
  return <PricingView lang="en" />;
}
