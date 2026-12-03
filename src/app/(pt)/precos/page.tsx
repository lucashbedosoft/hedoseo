import type { Metadata } from "next";
import { PLANS } from "@/lib/billing/plans";
import { languageAlternates } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { PricingView } from "./PricingView";

export const metadata: Metadata = {
  title: "Planos e preços da ferramenta de SEO",
  description: `Preços da Hedoseo: grátis para começar e, a partir de R$ ${PLANS.starter.priceBRL}/mês, correção pronta para cada erro de SEO. Mensal ou anual, no Pix ou no cartão, com 7 dias para desistir.`,
  alternates: { canonical: "/precos", languages: languageAlternates("/precos") },
  openGraph: { ...ogBase("pt"), url: "/precos", title: "Planos e preços | Hedoseo" },
};

/**
 * Página de planos em português. Estática: o ciclo (?ciclo=anual), o login e o e-mail do checkout são
 * resolvidos no navegador. O corpo fica em PricingView.tsx e os textos em copy.tsx (usados também por /en/pricing).
 */
export default function Precos() {
  return <PricingView lang="pt" />;
}
