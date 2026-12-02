import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GUIDES_EN, getGuide, guidePathEn, guidePathPt } from "@/content/guides-en";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { Shell } from "@/components/site/Shell";
import { formatDate, href, languageAlternatesEn } from "@/lib/i18n";
import { AuditCta } from "@/app/(pt)/guia/AuditCta";
import { Prose } from "@/app/(pt)/guia/Prose";

type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES_EN.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const guide = getGuide((await params).slug);
  if (!guide) return {};
  const path = guidePathEn(guide.slug);
  return {
    title: guide.seoTitle ?? guide.title,
    description: guide.description,
    alternates: { canonical: path, languages: languageAlternatesEn(path) },
    openGraph: {
      type: "article",
      url: path,
      title: guide.title,
      description: guide.description,
      publishedTime: guide.published,
      modifiedTime: guide.updated,
    },
  };
}

export default async function GuidePage({ params }: Params) {
  const guide = getGuide((await params).slug);
  if (!guide) notFound();
  const url = `${SITE_URL}${guidePathEn(guide.slug)}`;
  const guidesUrl = `${SITE_URL}${href("en", "guides")}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: guide.title,
        description: guide.description,
        datePublished: guide.published,
        dateModified: guide.updated,
        inLanguage: "en",
        mainEntityOfPage: url,
        image: `${SITE_URL}/og.jpg`,
        author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
        publisher: { "@id": `${SITE_URL}/#org` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}${href("en", "home")}` },
          { "@type": "ListItem", position: 2, name: "Guides", item: guidesUrl },
          { "@type": "ListItem", position: 3, name: guide.title, item: url },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: guide.faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
  const others = GUIDES_EN.filter((g) => g.slug !== guide.slug);

  return (
    <Shell lang="en" current="guia" altHref={guidePathPt(guide.ptSlug)}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <main id="conteudo" tabIndex={-1} className="g-main">
        <div className="wrap">
          <nav aria-label="Breadcrumb" className="crumbs">
            <Link href={href("en", "home")}>Home</Link>
            <span aria-hidden="true">/</span>
            <Link href={href("en", "guides")}>Guides</Link>
          </nav>
          <article>
            <header className="g-head">
              <h1>{guide.title}</h1>
              <p className="g-date">
                Updated <time dateTime={guide.updated}>{formatDate(guide.updated, "en")}</time>
              </p>
            </header>
            <Prose body={guide.body} />
            <section className="faq" aria-labelledby="faq-title">
              <h2 id="faq-title">Frequently asked questions</h2>
              <dl>
                {guide.faq.map((f) => (
                  <div key={f.q}>
                    <dt>{f.q}</dt>
                    <dd>{f.a}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </article>
          <AuditCta lang="en" />
          <section className="more" aria-labelledby="more-title">
            <h2 id="more-title">Keep reading</h2>
            <ul>
              {others.map((g) => (
                <li key={g.slug}>
                  <Link href={guidePathEn(g.slug)}>
                    {g.title}
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </Shell>
  );
}
