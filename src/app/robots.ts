import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// /entrar não é bloqueada: ela tem noindex, e o Google só respeita o noindex se puder abrir a página.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/painel", "/auth/", "/assinatura/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
