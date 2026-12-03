import type { MetadataRoute } from "next";
import { GUIAS } from "@/content/guias";
// importar também registra os pares /guia/<pt> ↔ /en/guides/<en> para o hreflang
import { GUIDES_EN, guidePathEn } from "@/content/guides-en";
// importar também registra o par /bot ↔ /en/bot para o hreflang
import { BOT_PATH, BOT_UPDATED } from "@/content/bot";
import { languageAlternates, languageAlternatesEn } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";

/**
 * Data da última mudança de conteúdo das páginas fixas (o lastmod do sitemap). Atualize a data da página
 * quando o texto dela mudar de verdade: o Google só confia no lastmod que bate com mudanças reais.
 */
const UPDATED = {
  home: "2026-12-03",
  audit: "2026-12-03",
  pricing: "2026-12-03",
  about: "2026-12-03",
  login: "2026-12-03",
  /** termos e privacidade: igual a LEGAL_UPDATED de src/components/site/Legal.tsx (há teste) */
  legal: "2026-12-02",
} as const;

/** A data mais recente de uma lista AAAA-MM-DD. */
const latest = (dates: string[]) => dates.reduce((a, b) => (b > a ? b : a));

/** Só páginas públicas e indexáveis, nos dois idiomas. Painel, senha nova e API ficam de fora (ver robots.ts). */
export default function sitemap(): MetadataRoute.Sitemap {
  const guidesUpdated = latest(GUIAS.map((g) => g.updated));
  const guidesEnUpdated = latest(GUIDES_EN.map((g) => g.updated));
  const fixed: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: UPDATED.home, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/auditoria`, lastModified: UPDATED.audit, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/precos`, lastModified: UPDATED.pricing, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/guia`, lastModified: guidesUpdated, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/sobre`, lastModified: UPDATED.about, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}${BOT_PATH.pt}`, lastModified: BOT_UPDATED, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/entrar`, lastModified: UPDATED.login, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/termos`, lastModified: UPDATED.legal, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/privacidade`, lastModified: UPDATED.legal, changeFrequency: "yearly", priority: 0.2 },
  ];
  const guias: MetadataRoute.Sitemap = GUIAS.map((g) => ({
    url: `${SITE_URL}/guia/${g.slug}`,
    lastModified: g.updated,
    changeFrequency: "monthly",
    priority: 0.7,
  }));
  const en: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/en`, lastModified: UPDATED.home, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/en/audit`, lastModified: UPDATED.audit, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/en/pricing`, lastModified: UPDATED.pricing, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/en/guides`, lastModified: guidesEnUpdated, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/en/about`, lastModified: UPDATED.about, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}${BOT_PATH.en}`, lastModified: BOT_UPDATED, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/en/login`, lastModified: UPDATED.login, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/en/terms`, lastModified: UPDATED.legal, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/en/privacy`, lastModified: UPDATED.legal, changeFrequency: "yearly", priority: 0.2 },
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
