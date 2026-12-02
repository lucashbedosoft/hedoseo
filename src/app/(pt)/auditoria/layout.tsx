import type { Metadata } from "next";
import "@/components/hedo/hedo.css";
import "@/components/hedo/app.css";
import { JsonLd, SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { languageAlternates } from "@/lib/i18n";
import { OG_IMAGE, SITE_NAME, SITE_URL } from "@/lib/site";
import { hedoFonts } from "@/components/hedo/fonts";
import { getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Auditoria de SEO grátis: analise o SEO do seu site",
  description:
    "Cole o endereço do seu site e veja em segundos os erros de SEO técnico: indexação, títulos, links quebrados, velocidade, HTTPS e dados estruturados.",
  alternates: { canonical: "/auditoria", languages: languageAlternates("/auditoria") },
  openGraph: { type: "website", url: "/auditoria", title: "Auditoria de SEO grátis | Hedoseo", images: [OG_IMAGE] },
};

export default async function AuditoriaLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getCurrentUser();
  return (
    <div className={hedoFonts}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: `Auditoria de SEO grátis | ${SITE_NAME}`,
          url: `${SITE_URL}/auditoria`,
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web",
          description:
            "Analise o SEO técnico do seu site: indexação, títulos, links quebrados, velocidade, HTTPS e dados estruturados, com a perda estimada em R$.",
          offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
        }}
      />
      <div className="hp app-shell">
        <SiteTop active="auditoria" loggedIn={!!user} altHref="/en/audit" />
        {children}
        <SiteFoot altHref="/en/audit" />
      </div>
    </div>
  );
}
