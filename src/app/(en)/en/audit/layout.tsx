import type { Metadata } from "next";
import "@/components/hedo/hedo.css";
import "@/components/hedo/app.css";
import { JsonLd, SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { hedoFonts } from "@/components/hedo/fonts";
import { languageAlternatesEn } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { SITE_URL, organizationJsonLd } from "@/lib/site";
import { getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Free SEO audit: check your website's SEO",
  description:
    "Paste your site's address and see its technical SEO issues in under a minute: indexing, titles, broken links, speed, HTTPS and structured data.",
  alternates: { canonical: "/en/audit", languages: languageAlternatesEn("/en/audit") },
  openGraph: { ...ogBase("en"), url: "/en/audit", title: "Free SEO audit | Hedoseo" },
};

const URL_ = `${SITE_URL}/en/audit`;

// Service, not SoftwareApplication: see the note in src/app/(pt)/auditoria/layout.tsx.
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${URL_}#page`,
      url: URL_,
      name: "Free SEO audit",
      inLanguage: "en",
      isPartOf: { "@id": `${SITE_URL}/#site` },
      about: { "@id": `${URL_}#service` },
      publisher: { "@id": `${SITE_URL}/#org` },
    },
    {
      "@type": "Service",
      "@id": `${URL_}#service`,
      name: "Free SEO audit",
      serviceType: "Technical SEO audit",
      url: URL_,
      description: "A free check of a website's technical SEO: indexing, titles, broken links, speed, HTTPS and structured data.",
      provider: { "@id": `${SITE_URL}/#org` },
      offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
    },
    organizationJsonLd(),
  ],
};

export default async function AuditLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getCurrentUser();
  return (
    <div className={hedoFonts}>
      <JsonLd data={jsonLd} />
      <div className="hp app-shell">
        <SiteTop active="auditoria" loggedIn={!!user} lang="en" altHref="/auditoria" />
        {children}
        <SiteFoot lang="en" altHref="/auditoria" />
      </div>
    </div>
  );
}
