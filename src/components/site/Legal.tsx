import { formatDate, localeOf } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { Shell } from "./Shell";
import { SITE_URL } from "@/lib/site";

export const CONTACT_EMAIL = "suporte@hedoseo.com.br";
export const LEGAL_UPDATED = "2026-12-02";

/** Moldura das páginas de Termos e Privacidade (e Terms/Privacy em /en). */
export function Legal({
  title,
  name,
  path,
  children,
  lang = "pt",
  altHref,
}: {
  title: React.ReactNode;
  /** nome da página no JSON-LD e na trilha */
  name: string;
  /** caminho da página, com a barra inicial */
  path: string;
  children: React.ReactNode;
  lang?: Lang;
  /** a mesma página no outro idioma */
  altHref?: string;
}) {
  const date = formatDate(LEGAL_UPDATED, localeOf(lang));
  const home = lang === "en" ? `${SITE_URL}/en` : `${SITE_URL}/`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        url: `${SITE_URL}${path}`,
        name,
        inLanguage: lang === "en" ? "en" : "pt-BR",
        dateModified: LEGAL_UPDATED,
        publisher: { "@id": `${SITE_URL}/#org` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: lang === "en" ? "Home" : "Início", item: home },
          { "@type": "ListItem", position: 2, name, item: `${SITE_URL}${path}` },
        ],
      },
    ],
  };
  return (
    <Shell lang={lang} altHref={altHref}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <main id="conteudo" tabIndex={-1} className="g-main">
        <div className="wrap">
          <header className="g-head">
            <p className="eyebrow">Hedoseo</p>
            <h1>{title}</h1>
            <p className="g-date">
              {lang === "en" ? "Updated" : "Atualizado em"} <time dateTime={LEGAL_UPDATED}>{date}</time>
            </p>
          </header>
          <div className="prose">{children}</div>
        </div>
      </main>
    </Shell>
  );
}

export const Mail = () => <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
