/** Endereço público do site. Usado em canonical, sitemap, robots e dados estruturados. */
export const SITE_URL = "https://hedoseo.com.br";
export const SITE_NAME = "Hedoseo";

/**
 * Imagem padrão de compartilhamento. Toda página que define o próprio `openGraph` precisa repetir
 * `images`: o Next troca o objeto inteiro do layout pelo da página, e a imagem sumiria.
 */
export const OG_IMAGE = { url: "/og.jpg", width: 1200, height: 630, alt: "Hedoseo: o que trava seu site no Google, e a correção pronta" };
