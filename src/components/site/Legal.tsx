import { Shell } from "./Shell";
import { SITE_URL } from "@/lib/site";

export const CONTACT_EMAIL = "suporte@hedoseo.com.br";
export const LEGAL_UPDATED = "2026-12-01";

/** Moldura das páginas de Termos e Privacidade. */
export function Legal({ title, name, path, children }: { title: React.ReactNode; name: string; path: string; children: React.ReactNode }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", url: `${SITE_URL}${path}`, name, inLanguage: "pt-BR", dateModified: LEGAL_UPDATED, publisher: { "@id": `${SITE_URL}/#org` } },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name, item: `${SITE_URL}${path}` },
        ],
      },
    ],
  };
  return (
    <Shell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <main id="conteudo" tabIndex={-1} className="g-main">
        <div className="wrap">
          <header className="g-head">
            <p className="eyebrow">Hedoseo</p>
            <h1>{title}</h1>
            <p className="g-date">Atualizado em 1 de dezembro de 2026</p>
          </header>
          <div className="prose">{children}</div>
        </div>
      </main>
    </Shell>
  );
}

export const Mail = () => <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
