import type { Metadata } from "next";
import "@/components/hedo/hedo.css";
import "@/components/hedo/app.css";
import { JsonLd, SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { hedoFonts } from "@/components/hedo/fonts";
import { languageAlternatesEn } from "@/lib/i18n";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Free SEO audit: check your website's SEO",
  description:
    "Paste your site's address and see technical SEO issues in seconds: indexing, titles, broken links, speed, HTTPS and structured data.",
  alternates: { canonical: "/en/audit", languages: languageAlternatesEn("/en/audit") },
  openGraph: { url: "/en/audit", title: "Free SEO audit | Hedoseo", locale: "en_US" },
};

export default async function AuditLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getCurrentUser();
  return (
    <div className={hedoFonts}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: `Free SEO audit | ${SITE_NAME}`,
          url: `${SITE_URL}/en/audit`,
          inLanguage: "en",
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web",
          description:
            "Check your site's technical SEO: indexing, titles, broken links, speed, HTTPS and structured data, with the estimated loss.",
          offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
        }}
      />
      <div className="hp app-shell">
        <SiteTop active="auditoria" loggedIn={!!user} lang="en" altHref="/auditoria" />
        {children}
        <SiteFoot lang="en" altHref="/auditoria" />
      </div>
    </div>
  );
}
