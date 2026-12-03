import type { Metadata } from "next";
import { PLANS, type BillingInterval } from "@/lib/billing/plans";
import { languageAlternates } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { getCurrentUser } from "@/lib/supabase/server";
import { PricingView } from "./PricingView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Planos e preços da ferramenta de SEO",
  description: `Planos da Hedoseo: grátis para começar e, a partir de R$ ${PLANS.starter.priceBRL}/mês, correção pronta para cada erro de SEO. Mensal ou anual, no Pix ou no cartão.`,
  alternates: { canonical: "/precos", languages: languageAlternates("/precos") },
  openGraph: { ...ogBase("pt"), url: "/precos", title: "Planos e preços | Hedoseo" },
};

/** Página de planos em português. O corpo fica em PricingView.tsx e os textos em copy.tsx (usados também por /en/pricing). */
export default async function Precos({ searchParams }: { searchParams: Promise<{ ciclo?: string }> }) {
  const { user } = await getCurrentUser();
  // mensal por padrão; ?ciclo=anual abre no anual
  const cycle: BillingInterval = (await searchParams).ciclo === "anual" ? "year" : "month";
  return <PricingView lang="pt" loggedIn={!!user} cycle={cycle} email={user?.email ?? null} />;
}
