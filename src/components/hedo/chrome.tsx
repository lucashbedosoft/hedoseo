import Link from "next/link";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { CONTACT_EMAIL, NAV_TEXT, footerColumns, headerLinks, navLink, type NavKey, type NavLink } from "@/lib/nav";
import { AccountLink } from "@/components/site/AccountLink";

type Active = "planos" | "auditoria" | "painel" | "guia" | "entrar" | null;

const ACTIVE_KEY: Record<Exclude<Active, null>, NavKey | null> = {
  planos: "pricing",
  auditoria: "audit",
  guia: "guides",
  painel: null,
  entrar: null,
};

const MenuIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);

/**
 * Cabeçalho único das páginas React (planos, auditoria, guias, termos, retorno...). Os links vêm de
 * src/lib/nav.ts. Sem `loggedIn` (páginas estáticas), o link da conta decide no navegador pelo cookie.
 * No celular e em telas médias, os links vão para o menu (um <details>, funciona sem JS).
 */
export function SiteTop({
  active,
  loggedIn,
  lang = "pt",
  altHref,
  solid = false,
}: {
  active: Active;
  /** true/false quando o servidor já sabe; ausente = o navegador descobre pelo cookie */
  loggedIn?: boolean;
  lang?: Lang;
  /** mesma página no outro idioma (padrão: a home do outro idioma) */
  altHref?: string;
  /** cabeçalho em faixa sólida (páginas em papel, onde não há topo escuro por trás) */
  solid?: boolean;
}) {
  const t = NAV_TEXT[lang];
  const activeKey = active ? ACTIVE_KEY[active] : null;
  const links = headerLinks(lang);
  const loginHref = `${href(lang, "login")}?next=${encodeURIComponent(href(lang, "dashboard"))}`;
  const current = (k: NavKey) => (activeKey === k ? ("page" as const) : undefined);
  const account =
    loggedIn === undefined ? (
      <AccountLink
        loginHref={loginHref}
        dashboardHref={href(lang, "dashboard")}
        loginLabel={navLink(lang, "account").label}
        dashboardLabel={t.sites}
        current={active === "entrar" ? "page" : undefined}
      />
    ) : (
      <Link href={loggedIn ? href(lang, "dashboard") : loginHref} aria-current={active === "painel" || active === "entrar" ? "page" : undefined}>
        {loggedIn ? t.sites : navLink(lang, "account").label}
      </Link>
    );
  const item = (l: NavLink, className?: string) =>
    l.plain ? (
      <a key={l.key} className={className} href={l.href} aria-current={current(l.key)}>
        {l.label}
      </a>
    ) : (
      <Link key={l.key} className={className} href={l.href} aria-current={current(l.key)}>
        {l.label}
      </Link>
    );
  return (
    <>
      <a className="skip" href="#conteudo">
        {t.skip}
      </a>
      <header className={`top${solid ? " top-solid" : ""}`}>
        {/* a home é a landing estática (public/landing*.html): <a> comum evita o 404 do prefetch do Next */}
        <a className="logo" href={href(lang, "home")} aria-label={t.homeLabel}>
          <svg viewBox="0 0 26 26" fill="none" aria-hidden="true">
            <path d="M4 3v20M4 13h12M16 3v20" stroke="currentColor" strokeWidth="2" />
            <circle cx="21.5" cy="5" r="2.2" fill="#c2a878" />
          </svg>
          <b>HEDOSEO</b>
        </a>
        <nav className="nav" aria-label={t.main}>
          {links.map((l) => item(l, l.key === "pricing" ? "hide-m" : "hide-t"))}
          {account}
          <a className="lang-switch" href={altHref ?? t.other.path} hrefLang={t.other.lang} lang={t.other.lang}>
            {lang === "en" ? "PT" : "EN"}
            <span className="sr-only"> ({t.other.label})</span>
          </a>
        </nav>
        <details className="mnav">
          <summary>
            <MenuIcon />
            {t.menu}
          </summary>
          <nav className="mnav-panel" aria-label={t.main}>
            {links.map((l) => item(l))}
            <a href={altHref ?? t.other.path} hrefLang={t.other.lang} lang={t.other.lang}>
              {t.other.label}
            </a>
          </nav>
        </details>
        {/* na própria página de análise, o canto leva aos planos em vez de repetir "Analisar grátis" */}
        <Link className="corner" href={href(lang, active === "auditoria" ? "pricing" : "audit")}>
          <span>{active === "auditoria" ? t.seePlans : t.analyze}</span>
        </Link>
      </header>
    </>
  );
}

/** Rodapé único: produto, empresa (Sobre, robô, contato), Termos e Privacidade, e o outro idioma. */
export function SiteFoot({ lang = "pt", altHref }: { lang?: Lang; altHref?: string }) {
  const t = NAV_TEXT[lang];
  return (
    <footer className="site-foot">
      <div className="foot-in">
        <div className="foot-grid">
          <div className="foot-brand">
            <h2>Hedoseo</h2>
            <p>{t.tagline}</p>
          </div>
          {footerColumns(lang).map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2>{col.title}</h2>
              <ul>
                {col.links.map((l) => (
                  <li key={l.key}>
                    {l.plain ? <a href={l.href}>{l.label}</a> : <Link href={l.href}>{l.label}</Link>}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="foot-base">
          <span>© 2026 Hedoseo · {CONTACT_EMAIL}</span>
          <a href={altHref ?? t.other.path} hrefLang={t.other.lang} lang={t.other.lang}>
            {t.other.label}
          </a>
        </div>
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
