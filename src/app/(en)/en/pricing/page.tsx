import type { Metadata } from "next";
import { PRICES_USD } from "@/lib/billing/prices-usd";
import { languageAlternatesEn } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { PricingView } from "@/app/(pt)/precos/PricingView";

export const metadata: Metadata = {
  title: "SEO tool plans and pricing",
  description: `Hedoseo pricing: free to start, and from $${PRICES_USD.starter.month}/month for a ready-made fix for every SEO issue. Billed in USD, 7-day refund.`,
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
