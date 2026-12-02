import type { Metadata } from "next";
import { languageAlternates } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/supabase/server";
import { PricingView } from "./PricingView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Planos e preços da ferramenta de SEO",
  description:
    "Planos da Hedoseo: grátis para começar e Pro com correção pronta e prompts para IA em todos os erros de SEO. Cartão ou Pix.",
  alternates: { canonical: "/precos", languages: languageAlternates("/precos") },
};

/** Página de planos em português. O corpo e os textos ficam em PricingView.tsx e copy.tsx (usados também por /en/pricing). */
export default async function Precos({ searchParams }: { searchParams: Promise<{ ciclo?: string }> }) {
  const { user } = await getCurrentUser();
  // anual por padrão; ?ciclo=mensal (ou monthly) abre no mensal
  const ciclo = (await searchParams).ciclo;
  const cycle = ciclo === "mensal" || ciclo === "monthly" ? "monthly" : "annual";
  return <PricingView lang="pt" loggedIn={!!user} cycle={cycle} />;
}
