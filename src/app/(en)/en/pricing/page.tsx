import type { Metadata } from "next";
import { PRICES_USD } from "@/lib/billing/prices-usd";
import { languageAlternatesEn } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { PricingView } from "@/app/(pt)/precos/PricingView";

export const metadata: Metadata = {
  title: "SEO tool plans and pricing",
  description: `Hedoseo pricing: free to start, and from $${PRICES_USD.starter.month} a month, ready-made fixes and AI prompts for every SEO issue. Billed in US dollars through Stripe, monthly or annual, with 7 days to cancel for a refund.`,
  alternates: { canonical: "/en/pricing", languages: languageAlternatesEn("/en/pricing") },
  openGraph: { ...ogBase("en"), url: "/en/pricing", title: "Plans and pricing | Hedoseo" },
};

/**
 * Pricing page in English. Same body as /precos (see PricingView.tsx); prices in USD, charged by Stripe
 * (card, monthly or yearly auto-renewal). Static: the cycle (?cycle=annual), login and checkout email are resolved in the browser.
 */
export default function Pricing() {
  return <PricingView lang="en" />;
}
