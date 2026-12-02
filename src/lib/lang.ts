/**
 * Idioma do conteúdo gerado (relatório, correções, prompts, mensagens de erro).
 * "pt" = português do Brasil (padrão), "en" = inglês.
 * Rotas e formatação de moeda/data ficam em src/lib/i18n.ts.
 */
export type Lang = "pt" | "en";
export const LANGS: Lang[] = ["pt", "en"];

/** Um texto nos dois idiomas. */
export type L<T = string> = { pt: T; en: T };

/** Escolhe o texto do idioma. */
export const tr = <T>(lang: Lang, v: L<T>): T => v[lang];

/** Qualquer entrada (corpo de API, query string) vira um Lang válido; o padrão é português. */
export function langOf(x: unknown): Lang {
  return typeof x === "string" && x.toLowerCase().startsWith("en") ? "en" : "pt";
}

/** Código BCP 47 para Intl (números, datas, moeda). */
export const intlLocale = (lang: Lang) => (lang === "en" ? "en-US" : "pt-BR");
