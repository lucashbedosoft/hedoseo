/**
 * SEO guides in English, served at /en/guides/[slug]. Each one is the English counterpart of a Portuguese
 * guide in ./guias.ts (linked by `ptSlug`); they are adapted for an international audience, not translated
 * word for word. Body format is the same: blank-line paragraphs, "## " for subheadings, "- " for lists.
 *
 * Importing this module registers every pair in TRANSLATED_PATHS (src/lib/i18n.ts), so hreflang tags and the
 * sitemap pick up the translation. Any module that calls languageAlternates() for a guide path must import it.
 */
import { PLANS } from "@/lib/billing/plans";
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
        a: `Yes, for finding the most common technical problems. The free version of Hedoseo checks up to ${PLANS.free.limits.maxPagesPerAudit} pages and lists the errors by priority.`,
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

Write down the issues. Fix what blocks indexing first, then what affects the most pages. Analyze the site again after every major change. On Hedoseo's paid plans (from Starter), the site is re-audited every week and you get an email when something gets worse, and every issue comes with a ready-to-paste fix.`,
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
  {
    slug: "site-not-showing-on-google",
    ptSlug: "site-nao-aparece-no-google",
    title: "Website not showing up on Google: 9 reasons and how to fix them",
    seoTitle: "Website not on Google? 9 reasons and fixes",
    description:
      "Website not showing up on Google? Here are the 9 most common reasons, from a forgotten noindex to a site that's too new, and how to fix each one today.",
    keyword: "website not showing up on google",
    published: "2026-12-02",
    updated: "2026-12-02",
    body: `First, figure out whether your site doesn't show up at all or shows up but far down the results. Those are different problems with different fixes.

Search Google for site:yourdomain.com (no space after the colon). If nothing comes up, Google hasn't indexed the site yet, and reasons 1 to 6 below are the likely suspects. If pages do come up, the site is indexed and the problem is ranking. Skip to reasons 7 to 9.

## 1. The site is new and Google hasn't found it yet

A newly launched domain can take anywhere from a few days to a few weeks to be discovered. You don't have to just wait:

- Add the site to Google Search Console (it's free) and verify that you own it.
- Submit your sitemap under "Sitemaps". The address is usually yourdomain.com/sitemap.xml.
- Use "URL Inspection" on the home page and click "Request indexing".

Do the same in Bing Webmaster Tools. It feeds Bing, DuckDuckGo and some of the searches ChatGPT runs.

## 2. A forgotten noindex tag

This is the most common mistake after launching a site. While a site is being built, WordPress and other platforms mark it as hidden from search engines, and nobody turns that off afterward.

In WordPress, go to Settings > Reading and make sure "Discourage search engines from indexing this site" is unchecked. On any platform, open the page source (Ctrl+U) and search for noindex. If you find it, remove it from the pages that should show up.

## 3. robots.txt is blocking Google

Open yourdomain.com/robots.txt. If there's a "Disallow: /" line right under "User-agent: *", the whole site is closed to crawlers. Delete that line and only block private areas, like the admin panel and the cart.

## 4. The pages return errors

Google doesn't index pages that return 404 (not found) or 500 (server error). It also distrusts sites that take too long to respond or go down often. In Search Console, the "Pages" report shows how many URLs are left out of the index and why.

## 5. The canonical tag points somewhere else

The canonical tag tells Google which version of a page is the official one. When it points to a different URL, for example the home page on every page, Google follows it and leaves the page out. Every page should have a canonical tag pointing to itself.

## 6. The content only appears after JavaScript runs

Sites built entirely in the browser (some site builders and React apps without server-side rendering) hand crawlers an almost empty page. Google does process JavaScript, but with a delay and not always completely. AI crawlers usually don't try at all. Your main text needs to be in the HTML the server sends.

## 7. No page covers what people are searching for

If your site is just a home page with "Welcome" and a list of services, it has no way to show up for "dentist open on Saturdays in Denver". Every important service or product needs its own page, with a title and text that use the words your customers type.

## 8. Generic titles and descriptions

The title tag is the main text of your result on Google. "Home" or "Homepage" says nothing. Write something like "Dental clinic in Denver | Clinic Name". The guide to [title tags and meta descriptions](/en/guides/title-tag-and-meta-description) shows how.

## 9. Nobody mentions your site

For competitive searches, Google prefers sites that other sites mention. For local businesses, the first step is a Google Business Profile, with your address, hours and photos. After that come directories in your industry, partners and local press.

## How to find out which one is your problem in a minute

Checking all of this by hand takes time. The [free Hedoseo audit](/en/audit) tests noindex, robots.txt, canonical tags, page errors, titles, content that depends on JavaScript and more than 200 other checks, and shows you what to fix first.`,
    faq: [
      {
        q: "How long does Google take to show a new website?",
        a: "Anywhere from a few days to a few weeks. Adding the site to Google Search Console and submitting the sitemap usually speeds up discovery.",
      },
      {
        q: "Do I have to pay to show up on Google?",
        a: "No. Organic results are free. Paying (Google Ads) puts you in the ads, which are shown separately from the regular results.",
      },
      {
        q: "My site shows up in a site: search but not when I search for my service. Why?",
        a: "The site is indexed, but Google doesn't see it as the best answer for that search. Usually it's missing a page dedicated to the service, with a title and text that use your customers' words.",
      },
    ],
  },
  {
    slug: "how-to-show-up-on-google",
    ptSlug: "como-aparecer-no-google",
    title: "How to show up on Google: a guide for small businesses",
    seoTitle: "How to show up on Google: small business guide",
    description:
      "A step-by-step guide to getting your business on Google: Search Console, Google Business Profile, a page per service, the right titles and what to avoid.",
    keyword: "how to show up on google",
    published: "2026-12-02",
    updated: "2026-12-02",
    body: `Showing up on Google has two parts. First, Google has to know your site exists and be able to read its pages. Then it has to decide that your page is a good answer to what someone typed. This guide follows that order.

## Step 1: let Google in

- Create a Google Search Console account and add your domain. The most complete option is DNS verification, done in the dashboard where you bought the domain.
- Submit your sitemap (usually yourdomain.com/sitemap.xml) under "Sitemaps".
- Make sure the site doesn't have a noindex tag or a robots.txt blocking everything. The guide [website not showing up on Google](/en/guides/site-not-showing-on-google) shows how to check each one.

## Step 2: set up your Google Business Profile

If you serve customers in a city or region, this is the step that brings results fastest. Your Google Business Profile is what shows up on the map and in the panel on the right when someone searches for your business name or "service near me".

- Use your real business name, with no keywords stuffed into it.
- Pick your primary category carefully. It carries a lot of weight.
- Fill in your hours, phone number, website and real photos.
- Ask customers for reviews and reply to all of them, including the negative ones.

## Step 3: one page for each thing you sell

Google shows pages, not websites. If you do AC installation, maintenance and cleaning, create a page for each service. Each one should have:

- A title with the service and the city, for example "AC installation in Austin".
- Text that answers what a potential customer wants to know: rough price, turnaround time, what's included, service area.
- Photos of real jobs, with alt text describing each image.
- A clear way to ask for a quote: a chat button, a phone number or a form.

## Step 4: write what customers type

Before you write, think about the words your customers use, not the ones you use. A customer searches for "fridge repair", not "domestic refrigeration technical services". The suggestions that appear as you type in Google and the "People also ask" box are good sources of ideas.

## Step 5: a title and description for every page

The title and meta description are your page's free ad in the search results. Keep the title to about 60 characters with the main keyword near the start. Write a description of 120 to 155 characters that says why someone should click. See examples in the guide to [title tags and meta descriptions](/en/guides/title-tag-and-meta-description).

## Step 6: a fast site that works well on phones

Most searches happen on phones, and Google evaluates the mobile version of your site. Heavy images and too many plugins are the usual culprits. The guide to [slow websites](/en/guides/slow-website-core-web-vitals) explains how to measure speed and what to tackle first.

## Step 7: get mentioned

Links from other sites to yours are still a strong signal. For a small business, the easiest ones to get come from suppliers and partners, industry associations, reputable local directories and articles on local news sites.

## What to avoid

- Buying cheap link packages. At best they do nothing. At worst, your site gets penalized.
- Copying text from competitors or manufacturers. Google prefers the original source.
- Repeating the same keyword dozens of times in your text.
- Creating dozens of nearly identical pages where only the city name changes.

## How long it takes

Technical fixes and your Business Profile can pay off within weeks. Reaching the first page for a competitive search usually takes months of content and mentions. To find out where to start in your case, run the [free Hedoseo audit](/en/audit). It lists the errors by priority and estimates how much traffic each one costs you.`,
    faq: [
      {
        q: "Can I show up on Google without a website?",
        a: "Yes, with a Google Business Profile, which shows up on the map and when people search for your business name. But a website with a page for each service greatly expands the searches you can appear in.",
      },
      {
        q: "Does Google Ads help with organic rankings?",
        a: "No. Ads show up while you pay and don't change your position in the organic results.",
      },
      {
        q: "Do I need a blog to show up on Google?",
        a: "It's not required. For many local businesses, well-made pages for each service and a Business Profile bring more results than a blog.",
      },
    ],
  },
  {
    slug: "title-tag-and-meta-description",
    ptSlug: "title-e-meta-description",
    title: "Title tags and meta descriptions: how to write them to get clicks",
    seoTitle: "How to write title tags and meta descriptions",
    description:
      "The right length, where to put the keyword, and examples of title tags and meta descriptions that make people click your result on Google.",
    keyword: "meta description",
    published: "2026-12-02",
    updated: "2026-12-02",
    body: `The title tag and meta description make up your page's result on Google: the blue headline and the gray text below it. The title affects your ranking. The meta description doesn't affect ranking, but it decides whether people click on you or on a competitor.

## What the title tag is

It's the text inside the title tag in the page's code. It shows up in Google's results and in the browser tab. Don't confuse it with the visible heading at the top of the page (the H1). The two can be different.

## How to write a good title tag

- Keep it to about 60 characters. Past that, Google cuts it off with an ellipsis.
- Put the main keyword near the start, worded the way customers type it.
- Add something that sets you apart: a city, a price, a turnaround time, "free", the year.
- Put your brand name at the end, after a vertical bar or a dash.
- Use a different title on every page. Duplicate titles confuse Google about which page to show.

Examples:

- Weak: "Home". Better: "Dog grooming and pet supplies in Portland | Happy Paws".
- Weak: "Products". Better: "Food for neutered cats with next-day delivery | Happy Paws".
- Weak: "Services - Company". Better: "Bookkeeping for freelancers from $99/month | Clear Books".

## What the meta description is

It's a summary of about two lines, in the meta name="description" tag. Google uses this text in the result when it matches the search. When it doesn't, Google builds a snippet from sentences on the page itself. That's why it's worth writing a description that answers the main search.

## How to write a good meta description

- 120 to 155 characters.
- Say what people will find when they click and why your page is better.
- Include the keyword. Google bolds the terms people searched for.
- End with a call to action: "Get a quote", "See pricing", "Try it free".
- Write one description per page. Duplicate descriptions are almost always ignored.

An example for the bookkeeping page above: "Keep your freelance books in order without the headache: quarterly tax estimates, year-end filing and support by chat. Plans from $99/month. Get in touch."

## How to change them on your site

- WordPress: plugins like Yoast SEO and Rank Math add "SEO title" and "Meta description" fields at the bottom of every page.
- Wix, Shopify and Squarespace: look for "SEO" or "SEO settings" when editing each page or product.
- Custom site: edit the title and meta name="description" tags inside the head of each page.

## Common mistakes

- The same title on every page, usually just the business name.
- An auto-generated title with the file name or "Page 1".
- Empty meta descriptions on product pages.
- Repeating the keyword three times in the same title.

## How to find every page with a problem

On a site with dozens of pages, checking them one by one isn't practical. The [free Hedoseo audit](/en/audit) lists pages with missing, long, short or duplicate titles, and missing or duplicate meta descriptions. On [paid plans](/en/pricing), starting with Starter, it gives you the rewritten title and description ready to paste.`,
    faq: [
      {
        q: "Does a meta description help you rank higher on Google?",
        a: "Not directly. It isn't a ranking factor, but it increases clicks on your result, and more clicks mean more visits from the same position.",
      },
      {
        q: "Why does Google show different text instead of my description?",
        a: "Google replaces the description when it thinks another part of the page answers the search better. Specific descriptions that include the keyword get replaced less often.",
      },
      {
        q: "What's the ideal title tag length?",
        a: "About 60 characters. The real limit is width in pixels, so wide letters like M and W take up more space.",
      },
    ],
  },
  {
    slug: "slow-website-core-web-vitals",
    ptSlug: "site-lento-core-web-vitals",
    title: "Slow website: how to measure and improve Core Web Vitals",
    seoTitle: "Slow website? How to improve Core Web Vitals",
    description:
      "Understand LCP, INP and CLS, learn how to measure your site's speed, and see the fixes that speed up WordPress sites and online stores the most.",
    keyword: "core web vitals",
    published: "2026-12-02",
    updated: "2026-12-02",
    body: `A slow website loses customers before it loses rankings on Google. People who open a page on their phone and have to wait go back to the results and click on a competitor. Google measures this experience with three numbers, the Core Web Vitals.

## The three numbers

- **LCP (Largest Contentful Paint)**: how long the largest element on the screen, usually the hero image or the headline, takes to appear. Good: 2.5 seconds or less.
- **INP (Interaction to Next Paint)**: how long the page takes to react when someone taps a button or a menu. Good: 200 milliseconds or less. It replaced the old FID metric in 2024.
- **CLS (Cumulative Layout Shift)**: how much the page jumps around while it loads, like when you're about to tap a link and an ad pushes everything down. Good: 0.1 or less.

Google uses data from real visitors, on mobile and desktop, and looks at the value that 75% of visits reach.

## How to measure

- PageSpeed Insights (pagespeed.web.dev): paste the URL to see real-user data (when the site has enough traffic) and a lab test with suggestions.
- The "Core Web Vitals" report in Google Search Console: shows which groups of pages are doing poorly.
- Always test the mobile version first. That's the one Google evaluates.

## What slows a website down the most

- Huge images, like a 4 MB phone photo shown in an 800-pixel space.
- Too many plugins and third-party scripts: chat widgets, ad pixels, maps, social media widgets.
- Weak hosting that takes a long time to respond before it even sends the page.
- Fonts loaded from several places, in several weights.
- "Multipurpose" themes that load code for features you don't even use.

The fixes below are in order of impact. Start with the first one.

## 1. Images

- Convert them to WebP or AVIF and shrink them to the size they're shown at on screen.
- Use lazy loading (loading="lazy") for images below the fold, but never on the main image at the top. That one should load first.
- Set a width and height for every image. This prevents the jumps that hurt CLS.

## 2. Caching and compression

Turn on page caching and gzip or Brotli compression on the server. On WordPress, a caching plugin handles most of this. A CDN, such as Cloudflare's free plan, serves files from a server closer to the visitor.

## 3. Third-party scripts

List everything that loads on the page and ask whether it's still in use. A chat nobody answers, two ad pixels doing the same job and the Instagram widget in the footer can usually go without anyone missing them. Whatever stays can load after the page (with the defer or async attribute).

## 4. Hosting

If the server takes more than 600 milliseconds to start responding (the TTFB), no amount of browser-side optimization will make up for it. Very cheap shared hosting is the most common cause.

## 5. Sluggish interaction (poor INP)

This is usually too much JavaScript running at once: sliders, popups, tracking scripts. Remove what you don't need and defer the rest.

## Speed is more than a score

A score of 100 in PageSpeed doesn't guarantee the first page, and a score of 60 doesn't rule it out. Speed works as a tiebreaker between similar pages and, above all, keeps the visitors you already have. Fix whatever is in the "poor" range before chasing points.

The [free Hedoseo audit](/en/audit) flags heavy pages, images without a width and height, missing compression and caching, and scripts that block loading.`,
    faq: [
      {
        q: "Do Core Web Vitals affect Google rankings?",
        a: "Yes, as part of the page experience signals, but they carry less weight than content. They work as a tiebreaker between equally relevant pages.",
      },
      {
        q: "Why does PageSpeed give a different score every time?",
        a: "The lab test varies with the network and the server at that moment. Real-user data, when available, is more stable, and that's what Google uses.",
      },
      {
        q: "What's the ideal page load time?",
        a: "The main content should appear within 2.5 seconds on mobile (LCP). Below that, most visitors don't notice any slowness.",
      },
    ],
  },
  {
    slug: "how-to-show-up-on-chatgpt",
    ptSlug: "como-aparecer-no-chatgpt",
    title: "How to show up on ChatGPT, Gemini and Perplexity (GEO)",
    seoTitle: "How to show up on ChatGPT and AI search (GEO)",
    description:
      "What GEO is, how AI assistants choose which sites to cite, and what to do on your site so ChatGPT, Gemini and Perplexity read and recommend it.",
    keyword: "how to show up on chatgpt",
    published: "2026-12-02",
    updated: "2026-12-04",
    body: `More and more people ask ChatGPT, Gemini or Perplexity instead of searching on Google. Google itself now shows AI-generated answers above the results. GEO (Generative Engine Optimization) is the name for the work of getting your site read and cited in those answers.

It's worth being honest up front: nobody controls what an AI says, and anyone who promises to "get your business into ChatGPT" is selling something they can't deliver. What you can do is remove the blockers and make your content easy to read, understand and cite.

## How AI assistants find websites

When you ask a question that needs current information, the assistant may search the web, read a few pages and summarize them. Each company uses its own crawlers and sources, and not all of them explain in detail how pages are chosen. One thing Google does confirm: its AI features in Search (such as AI Overviews) rely on the same ranking systems and the Search index. In other words, solid SEO is still the foundation.

## 1. Separate search crawlers from training crawlers

Each company runs different crawlers for different jobs, and blocking the wrong one changes the outcome: blocking a training crawler doesn't remove your site from answers that use search, while blocking a search crawler can.

- OpenAI: OAI-SearchBot is for search (it surfaces sites in ChatGPT's search features). ChatGPT-User visits pages when a person asks, and OpenAI says robots.txt rules may not apply to it. GPTBot is for training.
- Anthropic: Claude-SearchBot improves Claude's search results and Claude-User fetches pages when someone asks Claude a question. ClaudeBot is for training.
- Google: Search and AI Overviews are fed by Googlebot, the same crawler as regular Search. Google-Extended is not a crawler: it is a robots.txt control over whether your content is used for training and for grounding Gemini answers, and it doesn't decide whether your site appears in Search.
- Perplexity: PerplexityBot is for search (it surfaces and links sites in results) and isn't used to train models. Perplexity-User visits pages when a person asks, and the company says it generally ignores robots.txt.

In short: to be found in answers that use search, don't block the search and on-request crawlers. Blocking the training ones (GPTBot, ClaudeBot, Google-Extended) is your choice and doesn't remove the site from those answers.

Many security plugins and services like Cloudflare offer a one-click "block AI bots" option. Before turning it on, check which crawlers it actually blocks.

## 2. Register your site with search engines

Add the site to Google Search Console and Bing Webmaster Tools and submit your sitemap. Being indexed is the first step for any answer that uses search. Bing is optional, but it's quick and many people forget it.

## 3. Content in the HTML, not only in JavaScript

Not every AI crawler runs JavaScript. If the page's text only appears after the browser builds the screen, the page looks empty to them. Test it by opening the page source (Ctrl+U). Your main text needs to be there.

## 4. Answer questions directly

AI assistants cite passages that answer a question clearly and completely. In practice:

- Start each section with the answer, then explain.
- Write subheadings as questions, the way people actually ask them.
- Give concrete numbers: price, turnaround time, size, service area.
- Keep dates and prices up to date. Old content gets dropped.

## 5. Structured data (JSON-LD schema)

Schema.org JSON-LD describes in code who your business is, what it sells, where it's located and how much things cost. It helps Google and AI assistants understand the page without ambiguity. At a minimum, add Organization (or LocalBusiness) on the home page, and Product, Service or Article on inner pages.

## 6. The llms.txt file (optional)

llms.txt is a proposed plain-text file at the root of your site that sums up what your business does and lists your most important pages. It isn't an adopted standard: Google says Search doesn't use files like it, and we found no confirmation from the other companies that they use it to fetch or cite sites. Create one if you like, but don't skip the rest because of it.

## 7. Get mentioned elsewhere

AI assistants give weight to what several trusted sources say about you: Google reviews, news articles, "best in the industry" lists, forums and review sites like Trustpilot. A business that only talks about itself on its own site is less likely to be recommended.

## How to tell whether your site is ready

The [free Hedoseo audit](/en/audit) has a GEO section that checks whether robots.txt allows the AI search crawlers and your JSON-LD schema, plus two optional items: llms.txt and training-crawler blocks. It also flags pages whose content depends on JavaScript.`,
    faq: [
      {
        q: "Can I pay to show up on ChatGPT?",
        a: "There's no official program for that today. The way in is to be found in search, have clear content and be mentioned by other sources.",
      },
      {
        q: "Does GEO replace SEO?",
        a: "No. Google's AI features build on Search, and your site has to be indexed to appear. A site without basic SEO is unlikely to show up in their answers.",
      },
      {
        q: "Does blocking GPTBot protect my content?",
        a: "It asks OpenAI not to use your pages to train its models. It doesn't remove your site from ChatGPT search, which depends on OAI-SearchBot. It's a business decision, and nobody can measure whether it changes how well a model knows your brand.",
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
