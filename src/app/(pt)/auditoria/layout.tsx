import type { Metadata } from "next";
import "@/components/hedo/hedo.css";
import "@/components/hedo/app.css";
import { JsonLd, SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { languageAlternates } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { SITE_URL, organizationJsonLd } from "@/lib/site";
import { hedoFonts } from "@/components/hedo/fonts";
import { getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Auditoria de SEO grátis: analise o SEO do seu site",
  description:
    "Cole o endereço do seu site e veja em menos de um minuto os erros de SEO técnico: indexação, títulos, links quebrados, velocidade e dados estruturados.",
  alternates: { canonical: "/auditoria", languages: languageAlternates("/auditoria") },
  openGraph: { ...ogBase("pt"), url: "/auditoria", title: "Auditoria de SEO grátis | Hedoseo" },
};

const URL_ = `${SITE_URL}/auditoria`;

/*
 * Service, e não SoftwareApplication/WebApplication: para o Google, esses dois tipos só valem com nota
 * (aggregateRating) ou avaliações (review), e o Teste de pesquisa aprimorada acusa erro sem elas.
 * A Hedoseo não tem avaliações para mostrar e não vamos inventar. Service com Offer é válido no schema.org
 * e não gera aviso no Search Console.
 */
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${URL_}#page`,
      url: URL_,
      name: "Auditoria de SEO grátis",
      inLanguage: "pt-BR",
      isPartOf: { "@id": `${SITE_URL}/#site` },
      about: { "@id": `${URL_}#service` },
      publisher: { "@id": `${SITE_URL}/#org` },
    },
    {
      "@type": "Service",
      "@id": `${URL_}#service`,
      name: "Auditoria de SEO grátis",
      serviceType: "Auditoria de SEO técnico",
      url: URL_,
      description:
        "Análise grátis do SEO técnico de um site: indexação, títulos, links quebrados, velocidade, HTTPS e dados estruturados.",
      provider: { "@id": `${SITE_URL}/#org` },
      offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
    },
    organizationJsonLd(),
  ],
};

export default async function AuditoriaLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getCurrentUser();
  return (
    <div className={hedoFonts}>
      <JsonLd data={jsonLd} />
      <div className="hp app-shell">
        <SiteTop active="auditoria" loggedIn={!!user} altHref="/en/audit" />
        {children}
        <SiteFoot altHref="/en/audit" />
      </div>
    </div>
  );
}
