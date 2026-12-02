/**
 * SEO guides in English, served at /en/guides/[slug]. Each one is the English counterpart of a Portuguese
 * guide in ./guias.ts (linked by `ptSlug`); they are adapted for an international audience, not translated
 * word for word. Body format is the same: blank-line paragraphs, "## " for subheadings, "- " for lists.
 *
 * Importing this module registers every pair in TRANSLATED_PATHS (src/lib/i18n.ts), so hreflang tags and the
 * sitemap pick up the translation. Any module that calls languageAlternates() for a guide path must import it.
 */
import { registerTranslation } from "@/lib/i18n";
import type { Guia } from "./guias";

export interface Guide extends Guia {
  /** slug of the Portuguese counterpart in GUIAS */
  ptSlug: string;
}

export const GUIDES_EN: Guide[] = [
  {
    slug: "seo-audit",
    ptSlug: "auditoria-de-seo",
    title: "SEO audit: what it is and how to do one, step by step",
    seoTitle: "SEO audit: what it is and how to do one",
    description:
      "Learn how to run a full SEO audit: crawling, indexing, titles, links, speed and structured data. Includes a checklist and a free tool.",
    keyword: "seo audit",
    published: "2026-12-01",
    updated: "2026-12-01",
    body: `An SEO audit is a review of your site that finds what stops Google and Bing from discovering, understanding and showing your pages. It won't bring in traffic by itself. It shows you where you're losing traffic you could already have.

This guide covers what to check, in what order, and how to fix it. If you'd rather skip the manual work, the [free Hedoseo audit](/en/audit) runs all of these checks in about a minute.

## When to run an SEO audit

- When the site is new and doesn't show up on Google yet.
- After a big change: a redesign, a new platform or a new domain.
- When traffic drops and you can't tell why.
- On an ongoing basis, at least once a month, because every new page can bring new errors.

## 1. Crawling: can Google get into the site?

Start with the basics. Open yourdomain.com/robots.txt and make sure there's no "Disallow: /" blocking everything. Check that the file points to your sitemap (the "Sitemap:" line).

Then open sitemap.xml. It should list only pages that exist, return a 200 status code and that you want in Google. URLs in the sitemap that return 404 or redirect waste the crawler's attention.

## 2. Indexing: can the pages appear in search?

- Look for a "noindex" meta robots tag on important pages. It's often left over from when the site was under construction.
- Every page should have a canonical tag pointing to itself (or to the main version, if there are duplicates).
- In Google Search Console, under "Pages", check which URLs weren't indexed and why.

## 3. Status codes and redirects

Pages that return 404 or 500 errors and redirect chains (A goes to B, which goes to C) get in the way of both crawlers and visitors. Use 301 redirects for permanent moves, and update internal links so they point straight to the final URL.

## 4. Titles, descriptions and headings

The title tag is still one of the strongest relevance signals. Every page needs a unique title, with the main keyword near the start and no more than about 60 characters.

- A unique meta description of 120 to 155 characters that gives people a reason to click.
- A single H1 per page that describes the topic.
- Subheadings in order (H2, then H3) without skipping levels.
- Alt text on images.

## 5. Internal and broken links

Internal links tell Google which pages matter. Pages with no links pointing to them (orphan pages) almost never rank. Broken links, internal or external, make a site look abandoned.

## 6. Speed and Core Web Vitals

A slow site loses visitors before it loses rankings. Check the size of the HTML, whether the server uses compression (gzip or Brotli), whether images are lazy-loaded, and the mobile scores in PageSpeed Insights.

## 7. Mobile, HTTPS and security

- The page needs a viewport meta tag and a responsive layout, because Google evaluates the mobile version.
- The whole site should load over HTTPS, with no images or scripts served over http (mixed content).
- An HSTS header tells browsers the site should only ever be opened securely.

## 8. Structured data

Structured data (schema.org JSON-LD) helps Google understand who you are: a business, a product, an article, an FAQ. The home page should have at least Organization and WebSite. A JSON-LD block with a syntax error is ignored entirely.

## How to prioritize fixes

Don't try to fix everything at once. Start with what blocks indexing (robots.txt, noindex, 5xx errors), then what affects many pages (duplicate titles, broken links), and leave the fine-tuning for last. Hedoseo already sorts issues this way and estimates what each one costs you in lost traffic.`,
    faq: [
      {
        q: "How long does an SEO audit take?",
        a: "Done by hand, anywhere from a few hours to a few days, depending on the size of the site. With a tool like Hedoseo, the technical checks are done in about a minute.",
      },
      {
        q: "Is a free SEO audit any good?",
        a: "Yes, for finding the most common technical problems. The free version of Hedoseo checks up to 25 pages and lists the errors by priority.",
      },
      {
        q: "After an audit, how long until rankings improve?",
        a: "Technical fixes usually show up in Google within a few weeks, as the crawler comes back to the site. Moving up in the rankings also depends on your content and your competition.",
      },
    ],
  },
  {
    slug: "how-to-analyze-website-seo",
    ptSlug: "como-analisar-o-seo-de-um-site",
    title: "How to analyze a website's SEO for free in 5 steps",
    seoTitle: "How to analyze a website's SEO for free",
    description:
      "How to check the SEO of any website without paying a thing: Search Console, PageSpeed, the site: search and a one-minute automated audit.",
    keyword: "analyze website seo",
    published: "2026-12-01",
    updated: "2026-12-01",
    body: `You can get a good read on a site's SEO health, yours or a competitor's, without spending anything. These five steps take less than half an hour.

## 1. See what Google already knows about the site

Search Google for site:yourdomain.com. The number of results is a rough estimate of how many pages are indexed. If it's far lower than the number of pages on the site, there's a crawling or indexing problem. Try the same search on Bing, which sometimes tells a different story.

## 2. Run an automated technical audit

Paste the URL into the [free Hedoseo SEO audit](/en/audit). In about a minute it crawls the pages and checks more than 40 things: robots.txt, sitemap, noindex, canonical tags, titles, descriptions, H1s, broken links, redirects, HTTPS, mobile, speed and structured data. Every issue comes with the reason it matters and a priority.

## 3. Measure mobile speed

Open Google's PageSpeed Insights and test the home page and one inner page. Focus on the Core Web Vitals: LCP (how long the main content takes to appear), INP (how quickly the page responds to a tap) and CLS (how much the page jumps around while it loads).

## 4. Check Google Search Console and Bing Webmaster Tools

If the site is yours, these two free tools show data you can't get anywhere else: which searches you appear for, how many clicks you get, your average position and which pages were left out of the index. Add the site to both and submit your sitemap.

## 5. Look at the page the way a visitor does

- Does the title in the browser tab and in Google describe the page well?
- Is it clear at first glance what the site offers and who it's for?
- Is there enough text for Google to understand the topic, or is it mostly images?
- Are the important pages only a few clicks from the home page?

## What to do with the results

Write down the issues. Fix what blocks indexing first, then what affects the most pages. Analyze the site again after every major change. With a Hedoseo account, the site is re-audited every week and you get an email when something gets worse. On the Pro plan, every issue comes with a ready-to-paste fix.`,
    faq: [
      {
        q: "Can I analyze a competitor's SEO?",
        a: "Yes. The site: search, PageSpeed Insights and the Hedoseo audit work on any public website. Only Search Console and Bing Webmaster Tools require the site to be yours.",
      },
      {
        q: "What's the best free tool to analyze SEO?",
        a: "For search data, Google Search Console. For finding technical errors quickly, an automated audit like Hedoseo's. The two complement each other.",
      },
    ],
  },
  {
    slug: "seo-tools",
    ptSlug: "ferramentas-de-seo",
    title: "SEO tools: the best free and paid options in 2026",
    seoTitle: "The best free and paid SEO tools in 2026",
    description:
      "The SEO tools worth using: Search Console, Bing Webmaster Tools, PageSpeed, technical audits, keyword research and backlink tools.",
    keyword: "seo tools",
    published: "2026-12-01",
    updated: "2026-12-01",
    body: `No single SEO tool does everything. What works is combining a few, each for its own job. Here are the kinds of tools that matter and when to use each one.

## Official free tools

- **Google Search Console**: shows which searches your site appears for, clicks, average position and indexing problems. A must.
- **Bing Webmaster Tools**: the same for Bing, which also powers other search engines and AI assistants. You can import your site from Search Console in a few clicks.
- **PageSpeed Insights**: measures speed and Core Web Vitals on mobile and desktop.

## Technical SEO audit

An audit tool crawls your site the way Googlebot does and lists the errors: pages missing from the index, duplicate titles, broken links, redirect chains, missing HTTPS, invalid structured data.

[Hedoseo](/en/audit) runs this audit in about a minute and goes beyond a list of errors. It estimates what each issue is costing you and gives you the fix ready to use (code or copy) to paste into your site or send to your developer. The free plan checks up to 25 pages.

## Keyword research

These tools show what people search for and how often. Google's Keyword Planner is free with a Google Ads account. Paid tools give more detailed volume and difficulty estimates. A free tip: Google's own autocomplete and the "People also ask" box already surface plenty of ideas.

## Backlinks and competitors

Backlink tools show which sites link to you and to your competitors. They're useful for content strategy and partnerships, but they tend to be the most expensive. If you're just starting out, fixing the technical basics and publishing good content will pay off sooner.

## How to choose

- Start with the official free tools: Search Console and Bing Webmaster Tools.
- Use a technical audit to find and fix the errors on your site.
- Only invest in expensive keyword and backlink tools once the foundation is solid.

If you want a tool that keeps watching your site and tells you what to fix, [see Hedoseo's plans](/en/pricing).`,
    faq: [
      {
        q: "What's the best free SEO tool?",
        a: "Google Search Console, because it shows real search data for your site. For finding technical errors, the free Hedoseo audit is a good complement.",
      },
      {
        q: "Is it worth paying for an SEO tool?",
        a: "It is when your site brings in business and you need to keep an eye on it. A subscription that re-audits the site on its own and alerts you when something breaks saves hours of manual checking.",
      },
    ],
  },
  {
    slug: "technical-seo-checklist",
    ptSlug: "checklist-seo-tecnico",
    title: "Technical SEO checklist: 25 things to review on your site",
    seoTitle: "Technical SEO checklist: 25 items",
    description:
      "A complete technical SEO checklist for 2026: robots.txt, sitemap, canonical tags, titles, links, redirects, HTTPS, mobile and speed.",
    keyword: "technical seo checklist",
    published: "2026-12-01",
    updated: "2026-12-01",
    body: `Use this list to review your site. Each item is something Google or Bing uses to decide whether, and how, to show your pages. If you don't want to tick them off one by one, the [free Hedoseo audit](/en/audit) checks all of them automatically.

## Crawling

- robots.txt exists and loads without errors.
- robots.txt doesn't block the whole site or any important pages.
- robots.txt includes the sitemap URL.
- sitemap.xml exists and lists only valid URLs (status 200, no redirects).
- The sitemap doesn't include pages marked noindex.

## Indexing

- Important pages don't have a noindex meta robots tag.
- Every page has exactly one canonical tag.
- The canonical points to the page itself or to the main version, on the same domain.
- The canonical doesn't point to a page that returns an error.

## Status codes and redirects

- No linked page returns a 404 or 500 error.
- There are no redirect chains.
- Permanent moves use 301, not 302.
- Internal links point straight to the final URL.

## On-page content

- Every page has a unique title with the keyword near the start.
- Every page has a unique meta description of 120 to 155 characters.
- Every page has a single H1.
- Subheadings follow the right order (H2, H3) without skipping levels.
- Images have alt text.

## Links

- There are no broken internal or external links.
- Every important page gets at least one internal link.
- Internal links don't use nofollow.

## Mobile, security and speed

- The viewport meta tag is present and the layout is responsive.
- The html element declares the language (for example, lang="en").
- The whole site uses HTTPS, with no mixed content, and sends the HSTS header.
- The HTML is under 300 KB, uses compression (gzip or Brotli), and images are lazy-loaded.

## Structured data

Finally, make sure the home page has Organization and WebSite structured data and that no JSON-LD block has a syntax error. Product, article and FAQ pages also benefit from the matching schema.org types.

## After the checklist

Fix what blocks indexing first, then what affects many pages. Submit your sitemap in Google Search Console and Bing Webmaster Tools, and request indexing for your main pages. Repeat the review every month, or let Hedoseo do it for you every week.`,
    faq: [
      {
        q: "How often should I review technical SEO?",
        a: "At least once a month, and always after a redesign, a platform change or a domain change.",
      },
      {
        q: "Is technical SEO enough to rank on Google?",
        a: "It's the foundation: without it, even good content may never get indexed. But to move up in the rankings you also need useful content and other sites linking to yours.",
      },
    ],
  },
];

export function getGuide(slug: string): Guide | undefined {
  return GUIDES_EN.find((g) => g.slug === slug);
}

/** English slug of a Portuguese guide, if it has a translation. */
export function enSlugOf(ptSlug: string): string | undefined {
  return GUIDES_EN.find((g) => g.ptSlug === ptSlug)?.slug;
}

/** Portuguese slug of an English guide. */
export function ptSlugOf(enSlug: string): string | undefined {
  return getGuide(enSlug)?.ptSlug;
}

export const guidePathPt = (ptSlug: string) => `/guia/${ptSlug}`;
export const guidePathEn = (enSlug: string) => `/en/guides/${enSlug}`;

// hreflang: every English guide declares its Portuguese counterpart (and vice versa)
for (const g of GUIDES_EN) registerTranslation(guidePathPt(g.ptSlug), guidePathEn(g.slug));
