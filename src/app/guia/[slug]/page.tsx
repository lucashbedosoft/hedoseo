import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GUIAS, getGuia } from "@/content/guias";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { Prose } from "../Prose";
import { AuditCta, SiteHeader } from "../SiteHeader";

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
    title: guia.title,
    description: guia.description,
    alternates: { canonical: path },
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

const dateFmt = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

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
        image: `${SITE_URL}/og.png`,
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

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-14">
        <nav aria-label="Trilha" className="text-sm text-neutral-500">
          <Link href="/" className="hover:text-neutral-300">Início</Link> /{" "}
          <Link href="/guia" className="hover:text-neutral-300">Guias</Link>
        </nav>
        <article>
          <h1 className="mt-4 text-4xl font-semibold leading-tight">{guia.title}</h1>
          <p className="mt-3 text-sm text-neutral-500">
            Atualizado em <time dateTime={guia.updated}>{dateFmt.format(new Date(guia.updated))}</time>
          </p>
          <div className="mt-8">
            <Prose body={guia.body} />
          </div>
          <section className="mt-12">
            <h2 className="text-2xl font-semibold">Perguntas frequentes</h2>
            <dl className="mt-5 space-y-5">
              {guia.faq.map((f) => (
                <div key={f.q}>
                  <dt className="font-semibold text-neutral-100">{f.q}</dt>
                  <dd className="mt-1 text-neutral-400">{f.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        </article>
        <AuditCta />
        <section className="mt-14">
          <h2 className="text-xl font-semibold">Leia também</h2>
          <ul className="mt-4 space-y-2">
            {others.map((g) => (
              <li key={g.slug}>
                <Link href={`/guia/${g.slug}`} className="text-sky-300 hover:text-sky-200">{g.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
