import type { MetadataRoute } from "next";
import { GUIAS } from "@/content/guias";
import { SITE_URL } from "@/lib/site";

/** Só páginas públicas e indexáveis. Painel, login e API ficam de fora (ver robots.ts). */
export default function sitemap(): MetadataRoute.Sitemap {
  const fixed: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/auditoria`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/precos`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/guia`, changeFrequency: "weekly", priority: 0.7 },
  ];
  const guias: MetadataRoute.Sitemap = GUIAS.map((g) => ({
    url: `${SITE_URL}/guia/${g.slug}`,
    lastModified: g.updated,
    changeFrequency: "monthly",
    priority: 0.7,
  }));
  return [...fixed, ...guias];
}
