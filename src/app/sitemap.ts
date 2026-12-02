import type { MetadataRoute } from "next";
import { GUIAS } from "@/content/guias";
// importar também registra os pares /guia/<pt> ↔ /en/guides/<en> para o hreflang
import { GUIDES_EN, guidePathEn } from "@/content/guides-en";
import { languageAlternates, languageAlternatesEn } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";

/** Só páginas públicas e indexáveis, nos dois idiomas. Painel, login e API ficam de fora (ver robots.ts). */
export default function sitemap(): MetadataRoute.Sitemap {
  const fixed: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/auditoria`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/precos`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/guia`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/sobre`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/termos`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/privacidade`, changeFrequency: "yearly", priority: 0.2 },
  ];
  const guias: MetadataRoute.Sitemap = GUIAS.map((g) => ({
    url: `${SITE_URL}/guia/${g.slug}`,
    lastModified: g.updated,
    changeFrequency: "monthly",
    priority: 0.7,
  }));
  const en: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/en`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/en/audit`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/en/pricing`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/en/guides`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/en/about`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/en/terms`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/en/privacy`, changeFrequency: "yearly", priority: 0.2 },
    ...GUIDES_EN.map((g) => ({
      url: `${SITE_URL}${guidePathEn(g.slug)}`,
      lastModified: g.updated,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
  return [...fixed, ...guias, ...en].map((e) => {
    const path = e.url.slice(SITE_URL.length) || "/";
    const isEn = path === "/en" || path.startsWith("/en/");
    return { ...e, alternates: { languages: isEn ? languageAlternatesEn(path) : languageAlternates(path) } };
  });
}
