import { formatDate, localeOf } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { Shell } from "./Shell";

export const CONTACT_EMAIL = "suporte@hedoseo.com.br";
export const LEGAL_UPDATED = "2026-12-01";

/** Moldura das páginas de Termos e Privacidade (e Terms/Privacy em /en). */
export function Legal({
  title,
  children,
  lang = "pt",
  altHref,
}: {
  title: React.ReactNode;
  children: React.ReactNode;
  lang?: Lang;
  /** a mesma página no outro idioma */
  altHref?: string;
}) {
  const date = formatDate(LEGAL_UPDATED, localeOf(lang));
  return (
    <Shell lang={lang} altHref={altHref}>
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
