import type { Lang } from "@/lib/lang";
import { SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { fontVars } from "./fonts";
import "@/components/hedo/hedo.css";
import "./site.css";

/*
 * Cabeçalho e rodapé das páginas fora da home (guias, login, 404, retorno da assinatura), no visual da home.
 * Links para a home usam <a> comum: ela é HTML estático (public/landing.html e public/landing-en.html) e o
 * <Link> do Next tentaria buscá-la como página React, o que dá 404 no console.
 */

export const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

type Current = "guia" | "precos" | "entrar";

const ACTIVE = { guia: "guia", precos: "planos", entrar: "entrar" } as const;

/** Casca das páginas fora da home: o mesmo cabeçalho e rodapé de src/components/hedo/chrome.tsx. */
export function Shell({
  children,
  className = "",
  current,
  lang = "pt",
  altHref,
  paper = false,
}: {
  children: React.ReactNode;
  className?: string;
  current?: Current;
  lang?: Lang;
  /** endereço desta página no outro idioma (padrão: a home do outro idioma) */
  altHref?: string;
  /** corpo em papel (guias, retorno): o cabeçalho vira uma faixa noite sólida */
  paper?: boolean;
}) {
  return (
    <div className={`${fontVars} hp ${className}`.trim()}>
      <SiteTop active={current ? ACTIVE[current] : null} lang={lang} altHref={altHref} solid={paper} />
      {children}
      <SiteFoot lang={lang} altHref={altHref} />
    </div>
  );
}
