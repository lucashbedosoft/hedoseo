/**
 * Idiomas do site: português do Brasil (raiz) e inglês (/en). Português: cobrança em reais pela Kiwify. Inglês: cobrança em
 * dólar pelo Stripe (PRICES_USD). USD_PER_BRL só converte valores que o código guarda em reais (perda estimada).
 *
 * Páginas em português ficam em src/app/(pt), em inglês em src/app/(en)/en; cada grupo tem o próprio
 * layout raiz (<html lang>). Para uma página nova nos dois idiomas, acrescente a rota em ROUTES:
 * o sitemap e as tags hreflang passam a apontar para a tradução sozinhos. Ver docs/INTERNACIONAL.md.
 */
import type { Lang } from "./lang";
import { SITE_URL } from "./site";

export type LocaleCode = "pt-BR" | "en";

export interface LocaleInfo {
  /** código BCP 47, usado em <html lang>, hreflang e Intl */
  code: LocaleCode;
  /** prefixo da URL. "" para o idioma principal */
  prefix: string;
  /** moeda padrão de preços e da perda estimada */
  currency: string;
  /** fuso usado em datas que o cliente vê */
  timeZone: string;
  /** og:locale */
  ogLocale: string;
}

export const LOCALES: Record<LocaleCode, LocaleInfo> = {
  "pt-BR": { code: "pt-BR", prefix: "", currency: "BRL", timeZone: "America/Sao_Paulo", ogLocale: "pt_BR" },
  en: { code: "en", prefix: "/en", currency: "USD", timeZone: "America/Sao_Paulo", ogLocale: "en_US" },
};

export const localeOf = (lang: Lang): LocaleCode => (lang === "en" ? "en" : "pt-BR");

/** Páginas que existem nos dois idiomas. Links internos usam href(lang, "pricing") em vez do caminho fixo. */
export const ROUTES = {
  home: { pt: "/", en: "/en" },
  analyze: { pt: "/#analisar", en: "/en#analyze" },
  pricing: { pt: "/precos", en: "/en/pricing" },
  plans: { pt: "/precos?ciclo=anual#planos", en: "/en/pricing?cycle=annual#plans" },
  audit: { pt: "/auditoria", en: "/en/audit" },
  guides: { pt: "/guia", en: "/en/guides" },
  login: { pt: "/entrar", en: "/en/login" },
  dashboard: { pt: "/painel", en: "/en/dashboard" },
  terms: { pt: "/termos", en: "/en/terms" },
  privacy: { pt: "/privacidade", en: "/en/privacy" },
  about: { pt: "/sobre", en: "/en/about" },
} as const satisfies Record<string, Record<Lang, string>>;
export type RouteKey = keyof typeof ROUTES;

export const href = (lang: Lang, key: RouteKey): string => ROUTES[key][lang];

export const DEFAULT_LOCALE: LocaleCode = "pt-BR";

/**
 * Caminhos com tradução: caminho em português → { en: caminho em inglês }.
 * Montado a partir de ROUTES; os guias acrescentam os seus em registerTranslation().
 */
export const TRANSLATED_PATHS: Record<string, Partial<Record<LocaleCode, string>>> = Object.fromEntries(
  Object.values(ROUTES)
    .filter((r) => !r.pt.includes("#") && !r.pt.includes("?"))
    .map((r) => [r.pt, { en: r.en }]),
);

export function registerTranslation(ptPath: string, enPath: string) {
  TRANSLATED_PATHS[ptPath] = { ...TRANSLATED_PATHS[ptPath], en: enPath };
}

/**
 * Cotação de referência para mostrar em dólar, no site em inglês, valores que o código guarda em reais
 * (perda estimada). Só exibição. Os preços dos planos em inglês NÃO passam por aqui: vêm de PRICES_USD.
 * Revise de tempos em tempos.
 */
export const USD_PER_BRL = 0.18;

/** Reais → dólares, arredondado para inteiro. */
export const toUSD = (brl: number): number => Math.round(brl * USD_PER_BRL);

/**
 * Valor em reais formatado no idioma da página: formatMoney(147) → "R$ 147";
 * formatMoney(147, "en") → "$26" (convertido por USD_PER_BRL).
 */
export function formatMoney(brl: number, locale: LocaleCode = DEFAULT_LOCALE, fractionDigits = 0): string {
  const value = LOCALES[locale].currency === "USD" ? toUSD(brl) : brl;
  return value.toLocaleString(locale, {
    style: "currency",
    currency: LOCALES[locale].currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

export function formatNumber(value: number, locale: LocaleCode = DEFAULT_LOCALE, maximumFractionDigits = 0): string {
  return value.toLocaleString(locale, { maximumFractionDigits });
}

/** Data por extenso ("1 de dezembro de 2026"). Datas sem hora (AAAA-MM-DD) são lidas em UTC para não voltar um dia. */
export function formatDate(iso: string, locale: LocaleCode = DEFAULT_LOCALE): string {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: dateOnly ? "UTC" : LOCALES[locale].timeZone,
  }).format(new Date(iso));
}

/**
 * Endereços alternativos de uma página, para hreflang (metadata `alternates.languages` e sitemap).
 * Sempre inclui o idioma principal e x-default; idiomas traduzidos entram quando listados em TRANSLATED_PATHS.
 */
export function languageAlternates(path: string): Record<string, string> {
  const out: Record<string, string> = { [DEFAULT_LOCALE]: SITE_URL + path };
  for (const [code, translated] of Object.entries(TRANSLATED_PATHS[path] ?? {})) {
    if (translated) out[code] = SITE_URL + translated;
  }
  out["x-default"] = SITE_URL + path;
  return out;
}

/** O mesmo, a partir do caminho em inglês (páginas em /en). */
export function languageAlternatesEn(enPath: string): Record<string, string> {
  const pt = Object.entries(TRANSLATED_PATHS).find(([, t]) => t.en === enPath)?.[0];
  return pt ? languageAlternates(pt) : { en: SITE_URL + enPath };
}
