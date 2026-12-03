/** Endereço público do site. Usado em canonical, sitemap, robots e dados estruturados. */
export const SITE_URL = "https://hedoseo.com.br";
export const SITE_NAME = "Hedoseo";

/**
 * Imagem padrão de compartilhamento. Toda página que define o próprio `openGraph` precisa repetir
 * `images`: o Next troca o objeto inteiro do layout pelo da página, e a imagem sumiria.
 * Use ogBase(lang) de src/lib/og.ts, que já traz a imagem certa para cada idioma.
 */
export const OG_IMAGE = { url: "/og.jpg", width: 1200, height: 630, alt: "Hedoseo: o que trava seu site no Google, e a correção pronta" };

/** A mesma imagem com o texto em inglês (public/og-en.jpg, mesmo fundo, mesmas fontes). */
export const OG_IMAGE_EN = { url: "/og-en.jpg", width: 1200, height: 630, alt: "Hedoseo: what holds your site back on Google, and the ready-made fix" };

/** E-mail de suporte e de contato público. Igual a CONTACT_EMAIL de src/components/site/Legal.tsx (há teste). */
export const SUPPORT_EMAIL = "suporte@hedoseo.com.br";

/**
 * Fundador, para o JSON-LD da Organization. Fica null até o dono decidir publicar nome e links
 * (pendência registrada no plano). Preencha assim: { name: "Nome Sobrenome", url: "https://...", sameAs: ["https://www.linkedin.com/in/..."] }.
 */
export const FOUNDER: { name: string; url?: string; sameAs?: string[] } | null = null;

/** Perfis oficiais da Hedoseo (LinkedIn, GitHub, X...). Vazio até existirem: não inventar. */
export const SAME_AS: string[] = [];

/**
 * Organization do JSON-LD, com o mesmo @id da home (public/landing.html). Páginas que citam
 * `{ "@id": ".../#org" }` incluem este nó no próprio @graph, para a referência fechar em qualquer página.
 */
export function organizationJsonLd(): Record<string, unknown> {
  return {
    "@type": "Organization",
    "@id": `${SITE_URL}/#org`,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png`, width: 512, height: 512 },
    email: SUPPORT_EMAIL,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: SUPPORT_EMAIL,
      availableLanguage: ["Portuguese", "English"],
    },
    ...(FOUNDER ? { founder: { "@type": "Person", ...FOUNDER } } : {}),
    ...(SAME_AS.length ? { sameAs: SAME_AS } : {}),
  };
}
