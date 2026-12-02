import Link from "next/link";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { fontVars } from "./fonts";
import "@/components/hedo/hedo.css";
import "./site.css";

/* Cabeçalho e rodapé das páginas do site (home, guias, login, 404, retorno da assinatura). */

export const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

type Current = "guia" | "precos" | "entrar";

const T = {
  pt: {
    skip: "Pular para o conteúdo",
    home: "Hedoseo, início",
    main: "Principal",
    guides: "Guias",
    plans: "Planos",
    login: "Entrar",
    analyze: "Analisar grátis",
    footer: "Links do rodapé",
    freeAudit: "Auditoria de SEO grátis",
    seoGuides: "Guias de SEO",
    terms: "Termos",
    privacy: "Privacidade",
    start: "Início",
    other: { label: "English", lang: "en", path: "/en" },
  },
  en: {
    skip: "Skip to content",
    home: "Hedoseo, home",
    main: "Main",
    guides: "Guides",
    plans: "Pricing",
    login: "Log in",
    analyze: "Free audit",
    footer: "Footer links",
    freeAudit: "Free SEO audit",
    seoGuides: "SEO guides",
    terms: "Terms",
    privacy: "Privacy",
    start: "Home",
    other: { label: "Português", lang: "pt-BR", path: "/" },
  },
};

export function Shell({
  children,
  className = "",
  current,
  lang = "pt",
  /** endereço desta página no outro idioma (padrão: a home do outro idioma) */
  altHref,
}: {
  children: React.ReactNode;
  className?: string;
  current?: Current;
  lang?: Lang;
  altHref?: string;
}) {
  const here = (c: Current) => (current === c ? ("page" as const) : undefined);
  const t = T[lang];
  const loginHref = lang === "en" ? "/en/login?next=%2Fen%2Fdashboard" : "/entrar?next=%2Fpainel";
  return (
    <div className={`${fontVars} hp ${className}`.trim()}>
      <a className="skip" href="#conteudo">
        {t.skip}
      </a>
      <header className="top">
        <Link className="logo" href={href(lang, "home")} aria-label={t.home}>
          <svg viewBox="0 0 26 26" fill="none" aria-hidden="true">
            <path d="M4 3v20M4 13h12M16 3v20" stroke="currentColor" strokeWidth="2" />
            <circle cx="21.5" cy="5" r="2.2" fill="#1d4ed8" />
          </svg>
          <span>
            <b>HEDOSEO</b>
            <small lang="en">SEO PLATFORM</small>
          </span>
        </Link>
        <nav className="nav" aria-label={t.main}>
          <Link className="hide-m" href={href(lang, "guides")} aria-current={here("guia")}>
            {t.guides}
          </Link>
          <Link href={href(lang, "pricing")} aria-current={here("precos")}>
            {t.plans}
          </Link>
          <Link href={loginHref} aria-current={here("entrar")}>
            {t.login}
          </Link>
          <Link className="lang-switch" href={altHref ?? t.other.path} hrefLang={t.other.lang} lang={t.other.lang}>
            {lang === "en" ? "PT" : "EN"}
            <span className="sr-only"> ({t.other.label})</span>
          </Link>
        </nav>
        <Link className="corner" href={href(lang, "analyze")}>
          <span>{t.analyze}</span>
        </Link>
      </header>
      {children}
      <footer>
        <div className="wrap">
          <span>© 2026 Hedoseo</span>
          <nav aria-label={t.footer}>
            <Link href={href(lang, "analyze")}>{t.freeAudit}</Link>
            <Link href={href(lang, "pricing")}>{t.plans}</Link>
            <Link href={href(lang, "guides")}>{t.seoGuides}</Link>
            <Link href={href(lang, "terms")}>{t.terms}</Link>
            <Link href={href(lang, "privacy")}>{t.privacy}</Link>
            <Link href={altHref ?? t.other.path} hrefLang={t.other.lang} lang={t.other.lang}>
              {t.other.label}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
