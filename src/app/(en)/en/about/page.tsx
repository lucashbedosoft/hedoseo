import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/site/Shell";
import { Mail } from "@/components/site/Legal";
import { href, languageAlternatesEn } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { SITE_NAME, SITE_URL, organizationJsonLd } from "@/lib/site";

const PATH = href("en", "about");

export const metadata: Metadata = {
  title: "About Hedoseo: how the audit works",
  description:
    "Who makes Hedoseo, what the audit checks, how it works under the hood and what the tool doesn't promise. Contact and support by email.",
  alternates: { canonical: PATH, languages: languageAlternatesEn(PATH) },
  openGraph: { ...ogBase("en"), url: PATH, title: "About Hedoseo" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "AboutPage",
      url: `${SITE_URL}${PATH}`,
      name: "About Hedoseo",
      inLanguage: "en",
      about: { "@id": `${SITE_URL}/#org` },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/en` },
        { "@type": "ListItem", position: 2, name: "About", item: `${SITE_URL}${PATH}` },
      ],
    },
    organizationJsonLd(),
  ],
};

/** About page in English. Same content as /sobre. */
export default function About() {
  return (
    <Shell lang="en" altHref={href("pt", "about")}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <main id="conteudo" tabIndex={-1} className="g-main">
        <div className="wrap">
          <header className="g-head">
            <p className="eyebrow">{SITE_NAME}</p>
            <h1>
              About <em>Hedoseo</em>
            </h1>
          </header>
          <div className="prose">
            <p>
              Hedoseo is an SEO tool for people who run a website and don&apos;t have the time or the budget to hire an
              agency just to find out what&apos;s wrong. It&apos;s built and run by one person in Brazil, and support is by
              email: <Mail />.
            </p>

            <h2>Why it exists</h2>
            <p>
              The well-known SEO tools are good, but they&apos;re expensive and full of jargon. They tell you &quot;duplicate
              title on 14 pages&quot; and stop there. If you run a shop, a practice or a service business, you&apos;re left
              wondering whether it matters, what it costs you and how to fix it.
            </p>
            <p>Hedoseo tries to answer all three at once: what&apos;s wrong, what it costs and how to fix it.</p>

            <h2>What the audit checks</h2>
            <p>
              Hedoseo visits your site&apos;s public pages the way Google&apos;s crawler would and runs more than 200
              technical checks:
            </p>
            <ul>
              <li>whether Google can crawl and index the site (robots.txt, sitemap, noindex, canonical, page errors);</li>
              <li>titles, descriptions, headings, images, internal links and broken links;</li>
              <li>speed, page weight, mobile, HTTPS and security headers;</li>
              <li>structured data (Schema JSON-LD) and social sharing;</li>
              <li>readiness for AI search (GEO): llms.txt, AI crawlers and content that depends on JavaScript.</li>
            </ul>
            <p>
              For each problem, Hedoseo shows the affected pages and a ready-made fix: the code to paste and a prompt to
              ask an AI, or whoever runs your site, to make the change.
            </p>

            <h2>How we estimate what problems cost you</h2>
            <p>
              Hedoseo has no access to your revenue or your real traffic. The loss in dollars is an estimate built on
              stated assumptions: visits per page, conversion rate and the average order value of a small or mid-sized
              site. Each problem takes a share of the visits on the pages it affects, and problems are added up without
              counting the same visit twice. The result is shown as a range, to make clear it&apos;s an order of
              magnitude, not a promise. You can swap in your own business numbers.
            </p>

            <h2>What Hedoseo doesn&apos;t promise</h2>
            <ul>
              <li>A ranking on Google, Bing or any other search engine. Nobody can honestly promise that.</li>
              <li>
                Showing up in ChatGPT, Gemini or Perplexity. Hedoseo checks whether your site lets AI tools read the
                content, but it doesn&apos;t query the AI tools.
              </li>
              <li>Replacing a content or brand strategy. The audit covers the technical foundation, which comes first.</li>
            </ul>

            <h2>Your data</h2>
            <p>
              The audit only reads public pages. We never ask for your site&apos;s password or admin access. The details
              are in the <Link href={href("en", "privacy")}>privacy policy</Link> and the{" "}
              <Link href={href("en", "terms")}>terms of use</Link>.
            </p>

            <h2>Get in touch</h2>
            <p>
              Questions, ideas or a result that looked wrong: write to <Mail />. To see the tool in action, the{" "}
              <Link href={href("en", "audit")}>free audit</Link> takes about a minute and needs no sign-up.
            </p>
          </div>
        </div>
      </main>
    </Shell>
  );
}
