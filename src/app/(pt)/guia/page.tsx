import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/site/Shell";
import { GUIAS } from "@/content/guias";
import { href, languageAlternates } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { SITE_URL, organizationJsonLd } from "@/lib/site";
import { AuditCta } from "./AuditCta";

export const metadata: Metadata = {
  title: "Guias de SEO em português",
  description:
    "Guias práticos de SEO: como fazer auditoria de SEO, analisar o SEO de um site, checklist de SEO técnico e as melhores ferramentas de SEO.",
  alternates: { canonical: "/guia", languages: languageAlternates("/guia") },
  openGraph: { ...ogBase("pt"), url: "/guia", title: "Guias de SEO em português | Hedoseo" },
};

export default function GuiasIndex() {
  const url = `${SITE_URL}/guia`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#page`,
        name: "Guias de SEO em português",
        url,
        inLanguage: "pt-BR",
        isPartOf: { "@id": `${SITE_URL}/#site` },
        publisher: { "@id": `${SITE_URL}/#org` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: GUIAS.map((g, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE_URL}/guia/${g.slug}`,
            name: g.title,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Guias", item: url },
        ],
      },
      organizationJsonLd(),
    ],
  };

  return (
    <Shell current="guia" paper altHref={href("en", "guides")}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <main id="conteudo" tabIndex={-1} className="g-main paper">
        <div className="wrap">
          <header className="g-head">
            <p className="eyebrow">Guias</p>
            <h1>
              SEO explicado <em>sem enrolação.</em>
            </h1>
            <p className="g-lead">
              O que fazer para o seu site aparecer no Google e no Bing: como achar os erros, em que ordem corrigir e que
              ferramentas usar. Cada guia termina com perguntas frequentes.
            </p>
          </header>
          <ul className="g-list">
            {GUIAS.map((g) => (
              <li key={g.slug}>
                <Link className="g-card" href={`/guia/${g.slug}`}>
                  <h2>{g.title}</h2>
                  <p>{g.description}</p>
                </Link>
              </li>
            ))}
          </ul>
          <AuditCta />
        </div>
      </main>
    </Shell>
  );
}
