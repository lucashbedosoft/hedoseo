import Link from "next/link";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { AccountLink } from "./AccountLink";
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

const T = {
  pt: {
    skip: "Pular para o conteúdo",
    home: "Hedoseo, início",
    main: "Principal",
    audit: "Auditoria",
    guides: "Guias",
    plans: "Planos",
    login: "Entrar",
    sites: "Meus sites",
    analyze: "Analisar grátis",
    footer: "Links do rodapé",
    freeAudit: "Auditoria de SEO grátis",
    seoGuides: "Guias de SEO",
    terms: "Termos",
    privacy: "Privacidade",
    about: "Sobre",
    start: "Início",
    other: { label: "English", lang: "en", path: "/en" },
  },
  en: {
    skip: "Skip to content",
    home: "Hedoseo, home",
    main: "Main",
    audit: "Audit",
    guides: "Guides",
    plans: "Pricing",
    login: "Log in",
    sites: "My sites",
    analyze: "Free audit",
    footer: "Footer links",
    freeAudit: "Free SEO audit",
    seoGuides: "SEO guides",
    terms: "Terms",
    privacy: "Privacy",
    about: "About",
    start: "Home",
    other: { label: "Português", lang: "pt-BR", path: "/" },
  },
};

export function Shell({
  children,
  className = "",
  current,
  lang = "pt",
  altHref,
}: {
  children: React.ReactNode;
  className?: string;
  current?: Current;
  lang?: Lang;
  /** endereço desta página no outro idioma (padrão: a home do outro idioma) */
  altHref?: string;
}) {
  const here = (c: Current) => (current === c ? ("page" as const) : undefined);
  const t = T[lang];
  const loginHref = lang === "en" ? "/en/login?next=%2Fen%2Fdashboard" : "/entrar?next=%2Fpainel";
  const home = href(lang, "home");
  return (
    <div className={`${fontVars} hp ${className}`.trim()}>
      <a className="skip" href="#conteudo">
        {t.skip}
      </a>
      <header className="top">
        <a className="logo" href={home} aria-label={t.home}>
          <svg viewBox="0 0 26 26" fill="none" aria-hidden="true">
            <path d="M4 3v20M4 13h12M16 3v20" stroke="currentColor" strokeWidth="2" />
            <circle cx="21.5" cy="5" r="2.2" fill="#c2a878" />
          </svg>
          <b>HEDOSEO</b>
        </a>
        <nav className="nav" aria-label={t.main}>
          <Link className="hide-m" href={href(lang, "audit")}>
            {t.audit}
          </Link>
          <Link className="hide-m" href={href(lang, "guides")} aria-current={here("guia")}>
            {t.guides}
          </Link>
          <Link href={href(lang, "pricing")} aria-current={here("precos")}>
            {t.plans}
          </Link>
          <AccountLink
            loginHref={loginHref}
            dashboardHref={href(lang, "dashboard")}
            loginLabel={t.login}
            dashboardLabel={t.sites}
            current={here("entrar")}
          />
          <a className="lang-switch" href={altHref ?? t.other.path} hrefLang={t.other.lang} lang={t.other.lang}>
            {lang === "en" ? "PT" : "EN"}
            <span className="sr-only"> ({t.other.label})</span>
          </a>
        </nav>
        <Link className="corner" href={href(lang, "audit")}>
          <span>{t.analyze}</span>
        </Link>
      </header>
      {children}
      <footer>
        <div className="wrap">
          <span>© 2026 Hedoseo</span>
          <nav aria-label={t.footer}>
            <Link href={href(lang, "audit")}>{t.freeAudit}</Link>
            <Link href={href(lang, "pricing")}>{t.plans}</Link>
            <Link href={href(lang, "guides")}>{t.seoGuides}</Link>
            <Link href={href(lang, "about")}>{t.about}</Link>
            <Link href={href(lang, "terms")}>{t.terms}</Link>
            <Link href={href(lang, "privacy")}>{t.privacy}</Link>
            <a href={home}>{t.start}</a>
            <a href={altHref ?? t.other.path} hrefLang={t.other.lang} lang={t.other.lang}>
              {t.other.label}
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
