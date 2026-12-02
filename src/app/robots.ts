import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// /entrar não é bloqueada: ela tem noindex, e o Google só respeita o noindex se puder abrir a página.
const PRIVATE = ["/api/", "/painel", "/admin", "/auth/", "/assinatura/", "/en/dashboard", "/en/subscription/"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      // Robôs de IA liberados de forma explícita: é o que a própria auditoria de GEO confere.
      { userAgent: ["GPTBot", "ClaudeBot", "Google-Extended", "OAI-SearchBot", "PerplexityBot"], allow: "/", disallow: PRIVATE },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
