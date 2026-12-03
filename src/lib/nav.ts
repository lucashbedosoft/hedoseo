/**
 * Lista única de links do cabeçalho e do rodapé das páginas React (SiteTop, SiteFoot e Shell).
 * A home estática (public/landing*.html) tem a sua cópia: ao mudar algo aqui, confira lá.
 */
import { href } from "./i18n";
import type { Lang } from "./lang";

export type NavKey = "home" | "audit" | "guides" | "pricing" | "account" | "about" | "bot" | "terms" | "privacy" | "contact";

export interface NavLink {
  key: NavKey;
  label: string;
  href: string;
  /** a home é HTML estático: usar <a> comum (o <Link> do Next tentaria buscá-la como página React) */
  plain?: boolean;
}

export const CONTACT_EMAIL = "suporte@hedoseo.com.br";

const LABELS: Record<Lang, Record<NavKey, string>> = {
  pt: {
    home: "Início",
    audit: "Auditoria",
    guides: "Guias",
    pricing: "Planos",
    account: "Entrar",
    about: "Sobre",
    bot: "Nosso robô",
    terms: "Termos",
    privacy: "Privacidade",
    contact: "Contato",
  },
  en: {
    home: "Home",
    audit: "Audit",
    guides: "Guides",
    pricing: "Pricing",
    account: "Log in",
    about: "About",
    bot: "Our crawler",
    terms: "Terms",
    privacy: "Privacy",
    contact: "Contact",
  },
};

export const NAV_TEXT = {
  pt: {
    skip: "Pular para o conteúdo",
    homeLabel: "Hedoseo, início",
    main: "Principal",
    menu: "Menu",
    sites: "Meus sites",
    analyze: "Analisar grátis",
    seePlans: "Ver planos",
    footer: "Rodapé",
    product: "Produto",
    company: "Empresa",
    legal: "Legal",
    freeAudit: "Auditoria de SEO grátis",
    tagline: "Auditoria de SEO técnico feita no Brasil, com a correção pronta de cada problema.",
    other: { label: "English", lang: "en", path: "/en" },
  },
  en: {
    skip: "Skip to content",
    homeLabel: "Hedoseo, home",
    main: "Main",
    menu: "Menu",
    sites: "My sites",
    analyze: "Free audit",
    seePlans: "See plans",
    footer: "Footer",
    product: "Product",
    company: "Company",
    legal: "Legal",
    freeAudit: "Free SEO audit",
    tagline: "Technical SEO audits made in Brazil, with a ready-made fix for each issue.",
    other: { label: "Português", lang: "pt-BR", path: "/" },
  },
} as const;

const BOT: Record<Lang, string> = { pt: "/bot", en: "/en/bot" };

/** Um link pela chave, no idioma pedido. */
export function navLink(lang: Lang, key: NavKey): NavLink {
  const label = LABELS[lang][key];
  switch (key) {
    case "home":
      return { key, label, href: href(lang, "home"), plain: true };
    case "account":
      return { key, label, href: href(lang, "login") };
    case "bot":
      return { key, label, href: BOT[lang] };
    case "contact":
      return { key, label, href: `mailto:${CONTACT_EMAIL}`, plain: true };
    default:
      return { key, label, href: href(lang, key) };
  }
}

/** Links do cabeçalho, na ordem (a conta e o idioma ficam à parte). */
export const headerLinks = (lang: Lang): NavLink[] => (["home", "audit", "guides", "pricing"] as const).map((k) => navLink(lang, k));

/** Colunas do rodapé. */
export const footerColumns = (lang: Lang): { title: string; links: NavLink[] }[] => {
  const t = NAV_TEXT[lang];
  return [
    { title: t.product, links: [{ ...navLink(lang, "audit"), label: t.freeAudit }, navLink(lang, "pricing"), navLink(lang, "guides")] },
    { title: t.company, links: (["about", "bot", "contact"] as const).map((k) => navLink(lang, k)) },
    { title: t.legal, links: (["terms", "privacy"] as const).map((k) => navLink(lang, k)) },
  ];
};
