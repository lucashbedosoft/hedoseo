import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/site/Shell";
import { GUIDES_EN, guidePathEn } from "@/content/guides-en";
import { href, languageAlternatesEn } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { SITE_URL, organizationJsonLd } from "@/lib/site";
import { AuditCta } from "@/app/(pt)/guia/AuditCta";

const PATH = href("en", "guides");

export const metadata: Metadata = {
  title: "SEO guides",
  description:
    "Practical SEO guides: how to run an SEO audit, analyze a website's SEO, work through a technical SEO checklist and pick the right SEO tools.",
  alternates: { canonical: PATH, languages: languageAlternatesEn(PATH) },
  openGraph: { ...ogBase("en"), url: PATH, title: "SEO guides | Hedoseo" },
};

export default function GuidesIndex() {
  const url = `${SITE_URL}${PATH}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#page`,
        name: "SEO guides",
        url,
        inLanguage: "en",
        isPartOf: { "@id": `${SITE_URL}/#site` },
        publisher: { "@id": `${SITE_URL}/#org` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: GUIDES_EN.map((g, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE_URL}${guidePathEn(g.slug)}`,
            name: g.title,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}${href("en", "home")}` },
          { "@type": "ListItem", position: 2, name: "Guides", item: url },
        ],
      },
      organizationJsonLd(),
    ],
  };

  return (
    <Shell lang="en" current="guia" paper altHref={href("pt", "guides")}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <main id="conteudo" tabIndex={-1} className="g-main paper">
        <div className="wrap">
          <header className="g-head">
            <p className="eyebrow">Guides</p>
            <h1>
              SEO explained, <em>no fluff.</em>
            </h1>
            <p className="g-lead">
              What it takes to get your site showing up on Google and Bing: how to find the errors, what to fix first and
              which tools to use. Every guide ends with a short FAQ.
            </p>
          </header>
          <ul className="g-list">
            {GUIDES_EN.map((g) => (
              <li key={g.slug}>
                <Link className="g-card" href={guidePathEn(g.slug)}>
                  <h2>{g.title}</h2>
                  <p>{g.description}</p>
                </Link>
              </li>
            ))}
          </ul>
          <AuditCta lang="en" />
        </div>
      </main>
    </Shell>
  );
}
