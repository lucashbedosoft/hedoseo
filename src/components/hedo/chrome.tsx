import Link from "next/link";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";

type Active = "planos" | "auditoria" | "painel" | null;

const T = {
  pt: {
    skip: "Pular para o conteúdo",
    home: "Hedoseo, início",
    main: "Principal",
    start: "Início",
    audit: "Auditoria",
    guides: "Guias",
    plans: "Planos",
    sites: "Meus sites",
    login: "Entrar",
    analyze: "Analisar grátis",
    seePlans: "Ver planos",
    footer: "Links do rodapé",
    freeAudit: "Auditoria de SEO grátis",
    seoGuides: "Guias de SEO",
    about: "Sobre",
    terms: "Termos",
    privacy: "Privacidade",
    other: "English",
    otherLang: "en",
    otherPath: "/en",
  },
  en: {
    skip: "Skip to content",
    home: "Hedoseo, home",
    main: "Main",
    start: "Home",
    audit: "Audit",
    guides: "Guides",
    plans: "Pricing",
    sites: "My sites",
    login: "Log in",
    analyze: "Free audit",
    seePlans: "See plans",
    footer: "Footer links",
    freeAudit: "Free SEO audit",
    seoGuides: "SEO guides",
    about: "About",
    terms: "Terms",
    privacy: "Privacy",
    other: "Português",
    otherLang: "pt-BR",
    otherPath: "/",
  },
};

/** Cabeçalho das páginas do app, igual ao da home. Fica por cima do painel .hero. */
export function SiteTop({
  active,
  loggedIn,
  lang = "pt",
  altHref,
}: {
  active: Active;
  loggedIn: boolean;
  lang?: Lang;
  /** mesma página no outro idioma (padrão: a home do outro idioma) */
  altHref?: string;
}) {
  const cur = (k: Active) => (active === k ? ({ "aria-current": "page" } as const) : {});
  const t = T[lang];
  const home = href(lang, "home");
  return (
    <>
      <a className="skip" href="#conteudo">
        {t.skip}
      </a>
      <header className="top">
        {/* a home é a landing estática (public/landing*.html): <a> comum evita o 404 do prefetch do Next */}
        <a className="logo" href={home} aria-label={t.home}>
          <svg viewBox="0 0 26 26" fill="none" aria-hidden="true">
            <path d="M4 3v20M4 13h12M16 3v20" stroke="currentColor" strokeWidth="2" />
            <circle cx="21.5" cy="5" r="2.2" fill="#c2a878" />
          </svg>
          <b>HEDOSEO</b>
        </a>
        <nav className="nav" aria-label={t.main}>
          {/* "hide-t": some já em telas médias (até 1000 px), onde o topo fica apertado */}
          <a className="hide-m hide-t" href={home}>
            {t.start}
          </a>
          <Link className="hide-m" href={href(lang, "audit")} {...cur("auditoria")}>
            {t.audit}
          </Link>
          <Link className="hide-m" href={href(lang, "guides")}>
            {t.guides}
          </Link>
          <Link href={href(lang, "pricing")} {...cur("planos")}>
            {t.plans}
          </Link>
          <Link href={href(lang, loggedIn ? "dashboard" : "login")} {...cur("painel")}>
            {loggedIn ? t.sites : t.login}
          </Link>
          <a className="lang-switch" href={altHref ?? t.otherPath} hrefLang={t.otherLang} lang={t.otherLang}>
            {lang === "en" ? "PT" : "EN"}
            <span className="sr-only"> ({t.other})</span>
          </a>
        </nav>
        {/* na própria página de análise, o canto leva aos planos em vez de repetir "Analisar grátis" */}
        <Link className="corner" href={href(lang, active === "auditoria" ? "pricing" : "audit")}>
          <span>{active === "auditoria" ? t.seePlans : t.analyze}</span>
        </Link>
      </header>
    </>
  );
}

export function SiteFoot({ lang = "pt", altHref }: { lang?: Lang; altHref?: string }) {
  const t = T[lang];
  return (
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
          <a href={href(lang, "home")}>{t.start}</a>
          <a href={altHref ?? t.otherPath} hrefLang={t.otherLang} lang={t.otherLang}>
            {t.other}
          </a>
        </nav>
      </div>
    </footer>
  );
}

/** Pontos e linhas de fundo do topo, no espírito da malha da home (estático, sem JS). */
export function Constellation() {
  const pts: [number, number][] = [
    [820, 90], [940, 150], [1060, 70], [1180, 160], [1300, 100], [1390, 220], [870, 260], [1000, 300],
    [1130, 260], [1260, 330], [1380, 400], [900, 430], [1040, 470], [1170, 420], [1320, 520], [960, 600],
    [1100, 620], [1240, 660], [1400, 640], [780, 520],
  ];
  const links: [number, number][] = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 6], [1, 7], [6, 7], [7, 8], [3, 8], [8, 9], [9, 10], [5, 10],
    [6, 11], [11, 12], [7, 12], [12, 13], [8, 13], [13, 14], [9, 14], [11, 15], [15, 16], [12, 16], [16, 17],
    [14, 17], [17, 18], [19, 11], [19, 15],
  ];
  return (
    <svg className="constellation" viewBox="0 0 1440 760" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      {links.map(([a, b]) => (
        <line key={`${a}-${b}`} x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} />
      ))}
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 5 === 2 ? 2.6 : 1.6} className={i % 5 === 2 ? "b" : undefined} />
      ))}
    </svg>
  );
}

export const Check = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12 5 5 9-10" />
  </svg>
);
export const Dash = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 12h10" />
  </svg>
);
export const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

/** Dados estruturados (schema.org) da página. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
