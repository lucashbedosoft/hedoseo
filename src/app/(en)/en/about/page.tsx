import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/site/Shell";
import { FounderCard, founderJsonLd } from "@/components/site/FounderCard";
import { Mail } from "@/components/site/Legal";
import { AuditCta } from "@/app/(pt)/guia/AuditCta";
import { href, languageAlternatesEn } from "@/lib/i18n";
import { ogBase } from "@/lib/og";
import { SITE_NAME, SITE_URL, organizationJsonLd } from "@/lib/site";

const PATH = href("en", "about");

export const metadata: Metadata = {
  title: "About Hedoseo: how the audit works",
  description:
    "Who makes Hedoseo, what the audit checks and what it doesn't do, how the score works and what the tool doesn't promise. Support by email.",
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
      about: {
        "@type": "Organization",
        "@id": `${SITE_URL}/#org`,
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        ...(founderJsonLd("en") && { founder: founderJsonLd("en") }),
      },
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
              Hedoseo is a technical SEO audit tool made in Brazil, for people who run a website and don&apos;t have the
              time or the budget to hire an agency just to find out what&apos;s wrong. Right now it&apos;s built and run
              by one person, and support is by email: <Mail />.
            </p>
          </div>

          <FounderCard lang="en" />

          <div className="prose">
            <h2>What the tool does</h2>
            <p>
              Hedoseo visits your site&apos;s public pages the way a search crawler does: it opens the home page, reads
              robots.txt and the sitemap and follows internal links up to your plan&apos;s page limit. On each page it
              runs the technical checks and puts everything into one report:
            </p>
            <ul>
              <li>whether Google can crawl and index the site (robots.txt, sitemap, noindex, canonical, page errors);</li>
              <li>titles, descriptions, headings, images, internal links and broken links;</li>
              <li>speed, page weight, mobile, HTTPS and security headers;</li>
              <li>structured data (JSON-LD) and link previews on social media;</li>
              <li>AI crawlers&apos; technical access (the GEO part).</li>
            </ul>
            <p>
              For each issue, the report shows the affected pages and what to do. Paid plans also include a ready-made
              fix: the code to paste and a prompt to ask an AI, or whoever runs your site, to make the change. The full
              list of checks, by area, is on the <Link href={href("en", "audit")}>audit page</Link>.
            </p>

            <h2>What it doesn&apos;t do</h2>
            <ul>
              <li>
                <strong>It doesn&apos;t promise a ranking</strong> on Google, Bing or any other search engine. Nobody can
                honestly promise that. The audit covers the technical foundation; rankings also depend on content, links
                and competition.
              </li>
              <li>
                <strong>It doesn&apos;t query the AI tools.</strong> The GEO part checks whether your site lets AI
                crawlers (such as GPTBot and ClaudeBot) in to read the content. It doesn&apos;t ask ChatGPT, Gemini or
                Perplexity anything, and it can&apos;t guarantee your site will show up in their answers.
              </li>
              <li>
                <strong>It doesn&apos;t touch your site.</strong> The ready-made fix is text for you (or your AI) to
                apply. Hedoseo never asks for a password, installs nothing and changes no page.
              </li>
              <li>
                <strong>It doesn&apos;t see your real traffic.</strong> It doesn&apos;t connect to Google Search Console or
                Analytics: everything it knows comes from your public pages.
              </li>
              <li>
                <strong>It doesn&apos;t read every page of a large site.</strong> Each plan has a page limit per audit, and
                the score only covers the pages that were crawled.
              </li>
            </ul>

            <h2 id="score">How the score works</h2>
            <p>
              Each area (crawling, indexing, titles, links, speed, security and the others) starts at 100 points. Each
              issue takes points off its area: more if it&apos;s serious, and more if it affects a larger share of the
              pages. The overall score is the average of the areas, with more weight on whatever stops Google from
              finding and indexing the site.
            </p>
            <p>
              A critical issue puts a ceiling on the overall score, even if everything else is fine: a site with a serious
              flaw shouldn&apos;t look almost perfect. Tips, which are good practices with no proven effect on rankings,
              show up in the report but don&apos;t cost points. The weights get adjusted as the tool improves.
            </p>

            <h2>What about the money figure?</h2>
            <p>
              Hedoseo has no access to your revenue or your traffic. So without your numbers, each issue shows a high,
              medium or low impact, not a money figure based on averages. When you enter your monthly visits, conversion
              rate and average order value, the estimate uses those numbers and shows a range, to make clear it&apos;s an
              estimate.
            </p>

            <h2>Your data</h2>
            <p>
              The audit only reads public pages. Without an account, the report isn&apos;t stored on our servers. The
              details are in the <Link href={href("en", "privacy")}>privacy policy</Link> and the{" "}
              <Link href={href("en", "terms")}>terms of use</Link>.
            </p>

            <h2>Get in touch</h2>
            <p>
              Questions, ideas or a result that looked wrong: write to <Mail />. Reports of wrong results are the emails
              that help the most.
            </p>
          </div>
          <AuditCta lang="en" />
        </div>
      </main>
    </Shell>
  );
}
