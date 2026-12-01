/**
 * Base para outros idiomas e moedas. Hoje o site só existe em português do Brasil, em reais.
 *
 * Para abrir um idioma novo (ex.: inglês em /en):
 * 1. Acrescente o idioma em LOCALES com o prefixo de URL e a moeda.
 * 2. Crie as páginas traduzidas sob o prefixo (ex.: src/app/en/...).
 * 3. Liste o caminho traduzido em TRANSLATED_PATHS. O sitemap e as tags hreflang passam a apontar para ele sozinhos.
 * Ver docs/INTERNACIONAL.md.
 */
import { SITE_URL } from "./site";

export type LocaleCode = "pt-BR";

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
};

export const DEFAULT_LOCALE: LocaleCode = "pt-BR";

/**
 * Caminhos que já têm tradução, por idioma. Ex.: { "/": { "en": "/en" } }.
 * Vazio enquanto o site só existe em português.
 */
export const TRANSLATED_PATHS: Record<string, Partial<Record<LocaleCode, string>>> = {};

/** Valor em dinheiro, ex.: formatMoney(147) → "R$ 147". */
export function formatMoney(value: number, locale: LocaleCode = DEFAULT_LOCALE, fractionDigits = 0): string {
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
