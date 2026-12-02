import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GUIAS, getGuia } from "@/content/guias";
import { enSlugOf, guidePathEn } from "@/content/guides-en";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { Shell } from "@/components/site/Shell";
import { formatDate, languageAlternates } from "@/lib/i18n";
import { AuditCta } from "../AuditCta";
import { Prose } from "../Prose";

type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIAS.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const guia = getGuia((await params).slug);
  if (!guia) return {};
  const path = `/guia/${guia.slug}`;
  return {
    title: guia.seoTitle ?? guia.title,
    description: guia.description,
    alternates: { canonical: path, languages: languageAlternates(path) },
    openGraph: {
      type: "article",
      url: path,
      title: guia.title,
      description: guia.description,
      publishedTime: guia.published,
      modifiedTime: guia.updated,
    },
  };
}

export default async function GuiaPage({ params }: Params) {
  const guia = getGuia((await params).slug);
  if (!guia) notFound();
  const url = `${SITE_URL}/guia/${guia.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: guia.title,
        description: guia.description,
        datePublished: guia.published,
        dateModified: guia.updated,
        inLanguage: "pt-BR",
        mainEntityOfPage: url,
        image: `${SITE_URL}/og.jpg`,
        author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
        publisher: { "@id": `${SITE_URL}/#org` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Guias", item: `${SITE_URL}/guia` },
          { "@type": "ListItem", position: 3, name: guia.title, item: url },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: guia.faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
  const others = GUIAS.filter((g) => g.slug !== guia.slug);
  const enSlug = enSlugOf(guia.slug);

  return (
    <Shell current="guia" altHref={enSlug ? guidePathEn(enSlug) : undefined}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <main id="conteudo" tabIndex={-1} className="g-main">
        <div className="wrap">
          <nav aria-label="Trilha" className="crumbs">
            <Link href="/">Início</Link>
            <span aria-hidden="true">/</span>
            <Link href="/guia">Guias</Link>
          </nav>
          <article>
            <header className="g-head">
              <h1>{guia.title}</h1>
              <p className="g-date">
                Atualizado em <time dateTime={guia.updated}>{formatDate(guia.updated)}</time>
              </p>
            </header>
            <Prose body={guia.body} />
            <section className="faq" aria-labelledby="faq-title">
              <h2 id="faq-title">Perguntas frequentes</h2>
              <dl>
                {guia.faq.map((f) => (
                  <div key={f.q}>
                    <dt>{f.q}</dt>
                    <dd>{f.a}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </article>
          <AuditCta />
          <section className="more" aria-labelledby="more-title">
            <h2 id="more-title">Leia também</h2>
            <ul>
              {others.map((g) => (
                <li key={g.slug}>
                  <Link href={`/guia/${g.slug}`}>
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
