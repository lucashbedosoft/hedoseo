import type { Metadata } from "next";
import { languageAlternatesEn } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/supabase/server";
import { PricingView } from "@/app/(pt)/precos/PricingView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "SEO tool plans and pricing",
  description:
    "Hedoseo plans: free to start, and Pro with ready-to-paste fixes and AI prompts for every SEO issue. Prices in Brazilian reais, paid by card.",
  alternates: { canonical: "/en/pricing", languages: languageAlternatesEn("/en/pricing") },
};

/** Pricing page in English. Same body as /precos (see PricingView.tsx); prices in BRL, card only (no Pix). */
export default async function Pricing({ searchParams }: { searchParams: Promise<{ cycle?: string }> }) {
  const { user } = await getCurrentUser();
  // annual by default; ?cycle=monthly opens on monthly
  const cycle = (await searchParams).cycle === "monthly" ? "monthly" : "annual";
  return <PricingView lang="en" loggedIn={!!user} cycle={cycle} />;
}
