/**
 * Open Graph (prévia de link no WhatsApp, LinkedIn, X, Reddit, Slack...).
 *
 * O Next troca o `openGraph` do layout pelo da página inteiro, sem juntar os campos. Uma página que
 * define `openGraph: { url, title }` perde a imagem, o og:type, o og:site_name e o og:locale do layout.
 * Por isso toda página espalha ogBase(lang) no próprio openGraph:
 *
 *   openGraph: { ...ogBase("en"), url: "/en/pricing", title: "SEO tool plans and pricing | Hedoseo" }
 *
 * O twitter:image não precisa ser repetido: os layouts raiz não fixam imagem no `twitter`, então o Next
 * copia a og:image final de cada página (inclusive a gerada por opengraph-image.tsx).
 *
 * public/og-en.jpg é a public/og.jpg com o texto em inglês: mesmo fundo e globo, mesmas fontes
 * (Fraunces e Hanken Grotesk de public/fonts), 1200x630.
 */
import type { Lang } from "./lang";
import { LOCALES, localeOf } from "./i18n";
import { OG_IMAGE, OG_IMAGE_EN, SITE_NAME } from "./site";

/** Imagem padrão de compartilhamento no idioma da página. */
export const ogImage = (lang: Lang) => (lang === "en" ? OG_IMAGE_EN : OG_IMAGE);

/** og:locale do idioma ("pt_BR" ou "en_US"). */
export const ogLocale = (lang: Lang) => LOCALES[localeOf(lang)].ogLocale;

/**
 * Campos comuns sem imagem: para páginas com opengraph-image.tsx própria (guias). Se o openGraph da
 * página tiver a chave `images`, o Next ignora a imagem gerada pelo arquivo.
 */
export function ogCommon(lang: Lang) {
  return { siteName: SITE_NAME, locale: ogLocale(lang) };
}

/** Campos comuns de todo openGraph de página: tipo, nome do site, idioma e imagem do idioma. */
export function ogBase(lang: Lang) {
  return { type: "website" as const, ...ogCommon(lang), images: [ogImage(lang)] };
}
