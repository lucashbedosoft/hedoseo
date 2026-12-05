/**
 * English text for every check, by check id. Used by toIssue() when the report language is "en".
 * Missing ids fall back to the Portuguese text, so keep this in sync with the checks
 * (tests/i18n-checks.test.ts fails if a check has no English entry).
 *
 * This file must not import types.ts or any check file (types.ts imports it): only ./limits.
 */
import { ANSWER_MIN_WORDS, LIMITS, LLMS_TXT_MAX_LINKS, PERF_LIMITS } from "./limits";

export interface CheckText {
  title: string;
  description: string;
  recommendation: string;
}

/** Core Web Vitals (pagespeed.ts fieldCheck): the description is `${what} Good is ${good}.` */
export const CWV_EN: Record<string, { title: string; what: string; good: string; recommendation: string }> = {
  "cwv-lcp": {
    title: "Main content takes too long to appear (LCP)",
    what: "LCP measures how long the largest element on the screen (banner, photo, heading) takes to appear.",
    good: "2.5 s or less",
    recommendation: "Compress and prioritize the main image (fetchpriority=\"high\", no lazy), use a CDN and cut down scripts at the top of the page.",
  },
  "cwv-inp": {
    title: "Page is slow to respond to taps (INP)",
    what: "INP measures how long the page takes to react when a visitor taps or clicks.",
    good: "200 ms or less",
    recommendation: "Cut heavy JavaScript, defer third-party scripts and break up long tasks.",
  },
  "cwv-cls": {
    title: "Page jumps around while loading (CLS)",
    what: "CLS measures how much the content moves on its own while the page loads.",
    good: "0.1 or less",
    recommendation: "Set width/height on images, reserve space for banners and ads, and use font-display: swap.",
  },
  "cwv-fcp": {
    title: "First thing on screen is slow to show (FCP)",
    what: "FCP measures when the first text or image appears.",
    good: "1.8 s or less",
    recommendation: "Reduce CSS and scripts that block rendering and improve server response time.",
  },
  "cwv-ttfb": {
    title: "Server is slow to respond for real users (TTFB)",
    what: "TTFB measures how long the server takes to start responding, measured on real visitors.",
    good: "0.8 s or less",
    recommendation: "Use page caching, a CDN close to your visitors and faster hosting.",
  },
};

/** Schema rules (schema.ts SCHEMA_RULES), by rule id: label and required-fields example. */
export const SCHEMA_EN: Record<string, { label: string; example: string }> = {
  article: { label: "Article (article/blog post)", example: "headline, image, datePublished, author" },
  product: { label: "Product", example: "name and offers (price) or reviews" },
  offer: { label: "Offer (product price)", example: "price and priceCurrency (e.g. USD)" },
  breadcrumb: { label: "BreadcrumbList (navigation trail)", example: "itemListElement with position, name and item" },
  faq: { label: "FAQPage (frequently asked questions)", example: "mainEntity with Question and acceptedAnswer" },
  question: { label: "Question (FAQ question)", example: "name and acceptedAnswer.text" },
  localbusiness: { label: "LocalBusiness (local business)", example: "name, address (street, city, ZIP code) and telephone" },
  organization: { label: "Organization (company)", example: "name (plus url and logo)" },
  event: { label: "Event", example: "name, startDate and location" },
  recipe: { label: "Recipe", example: "name and image" },
  rating: { label: "AggregateRating (average rating)", example: "ratingValue and ratingCount" },
  review: { label: "Review", example: "author and reviewRating.ratingValue" },
  video: { label: "VideoObject (video)", example: "name, thumbnailUrl and uploadDate" },
  jobposting: { label: "JobPosting (job opening)", example: "title, description, datePosted and hiringOrganization" },
  course: { label: "Course", example: "name, description and provider" },
  software: { label: "SoftwareApplication (app)", example: "name and offers or aggregateRating" },
  person: { label: "Person (person/author)", example: "name (plus url/sameAs)" },
};

const BASE: Record<string, CheckText> = {
  // ---------- status ----------
  "page-4xx": {
    title: "Linked pages responding with 4xx errors",
    description: "Links within the site lead to pages that respond with an error (e.g. 404). Visitors and search engines hit a dead end.",
    recommendation: "Restore the content, redirect (301) to the equivalent page or fix the links pointing to these URLs.",
  },
  "page-5xx": {
    title: "Pages with server errors (5xx)",
    description: "The server failed to respond to these pages, even on a second try. Recurring 5xx errors make Google crawl the site less.",
    recommendation: "Check the server logs for these routes and fix the cause of the error.",
  },
  "page-unreachable": {
    title: "Unreachable pages",
    description: "We couldn't get a response from these pages, even on a second try (timeout, DNS error or connection refused).",
    recommendation: "Make sure the server responds to these URLs in under 10 seconds and doesn't block bots.",
  },
  "page-blocked-bot": {
    title: "Pages blocked for our bot (403)",
    description: "These pages refused access to our bot (403, 401 or 429). This is usually a firewall or bot protection, not a broken page.",
    recommendation: "Open the pages in a browser. If they load, check with URL Inspection in Google Search Console whether Google can reach them too; if it can't, allow Googlebot in the firewall or CDN.",
  },
  "site-root-down": {
    title: "The domain's home page is down",
    description: "The domain's main address responds with an error. Anyone who types the site address lands on an error page.",
    recommendation: "Bring the domain root back online or redirect it (301) to the site's main page.",
  },
  "redirect-chain": {
    title: "Redirect chains",
    description: "These URLs go through 2 or more redirects before reaching the final page, which wastes crawl budget and slows loading.",
    recommendation: "Make each old URL redirect straight (a single 301) to the final destination.",
  },
  "temporary-redirect": {
    title: "Temporary redirects (302/307)",
    description: "Temporary redirects don't consolidate authority on the destination URL.",
    recommendation: "If the change is permanent, use 301 or 308.",
  },
  "internal-links-to-redirects": {
    title: "Internal links pointing to redirects",
    description: "The site links to internal URLs that redirect. Every click and every bot visit pays for an extra hop.",
    recommendation: "Update the links to point straight to the final URL.",
  },

  // ---------- crawlability ----------
  "robots-missing": {
    title: "robots.txt missing",
    description: "The site has no /robots.txt. It isn't required, but it's where search engines look for crawl rules and the sitemap address.",
    recommendation: "Create /robots.txt with at least \"User-agent: *\", \"Allow: /\" and \"Sitemap: https://yoursite/sitemap.xml\".",
  },
  "robots-4xx": {
    title: "robots.txt responds with an error (4xx)",
    description: "/robots.txt responds with an error instead of the file. Google treats this as if there were no robots.txt: the rules and sitemap declared in it don't apply.",
    recommendation: "Make /robots.txt respond 200 with the file (or 404 if the site doesn't need one). Check the firewall, bot protection and hosting plan.",
  },
  "robots-error": {
    title: "robots.txt returns a server error",
    description: "/robots.txt responds with a server error (5xx or 429) or doesn't respond, even on a second try. While this lasts, Google may stop crawling the site.",
    recommendation: "Make sure /robots.txt responds with 200 (or 404 if it doesn't exist).",
  },
  "robots-blocks-all": {
    title: "robots.txt blocks the entire site",
    description: "There's a \"Disallow: /\" rule for all bots. No page will be crawled by search engines.",
    recommendation: "Remove \"Disallow: /\" from the \"User-agent: *\" group, unless the site really should stay out of Google.",
  },
  "robots-no-sitemap": {
    title: "robots.txt doesn't declare the sitemap",
    description: "robots.txt exists but has no \"Sitemap:\" line.",
    recommendation: "Add \"Sitemap: https://yoursite/sitemap.xml\" to robots.txt.",
  },
  "blocked-by-robots": {
    title: "Pages linked but blocked by robots.txt",
    description: "The site links to these URLs, but robots.txt forbids crawling them. Make sure that's intentional.",
    recommendation: "If these pages should show up on Google, allow them in robots.txt.",
  },
  "sitemap-missing": {
    title: "XML sitemap not found",
    description: "No sitemap was found: robots.txt doesn't declare one and the standard addresses (/sitemap.xml, /sitemap_index.xml, /wp-sitemap.xml) don't exist.",
    recommendation: "Generate a sitemap.xml with all indexable pages and declare it in robots.txt and in Google Search Console.",
  },
  "sitemap-declared-broken": {
    title: "Sitemap declared in robots.txt is broken",
    description: "robots.txt points to a sitemap that responds with an error. Search engines that follow robots.txt can't read the list of pages.",
    recommendation: "Fix the robots.txt \"Sitemap:\" line with the right sitemap address (with https://) or make that address respond again.",
  },
  "sitemap-child-error": {
    title: "Child sitemap with an error",
    description: "The sitemap index lists files that respond with an error. The pages in those files don't reach Google through the sitemap.",
    recommendation: "Find out why these sitemaps fail (usually the plugin or route that generates them) and make them respond 200, or remove them from the index.",
  },
  "sitemap-bad-urls": {
    title: "Sitemap lists URLs with errors or redirects",
    description: "The sitemap should only contain final URLs that respond with 200. These responded with an error or redirected.",
    recommendation: "Remove URLs that redirect or fail from the sitemap and list the final URL instead.",
  },

  // ---------- indexability ----------
  noindex: {
    title: "Pages marked noindex",
    description: "These pages ask not to appear on Google (meta robots or X-Robots-Tag header).",
    recommendation: "Make sure it's intentional. If the page should rank, remove the noindex.",
  },
  "noindex-in-sitemap": {
    title: "Noindex pages listed in the sitemap",
    description: "The sitemap asks Google to index pages that mark themselves as noindex: a contradictory signal.",
    recommendation: "Remove them from the sitemap or drop the noindex.",
  },
  "canonical-missing": {
    title: "No canonical tag",
    description: "Without <link rel=\"canonical\">, Google decides on its own which version of the URL to index (with/without trailing slash, parameters, etc.).",
    recommendation: "Add a self-referencing canonical to every indexable page.",
  },
  "canonical-multiple": {
    title: "Multiple canonical tags",
    description: "The page declares more than one canonical. Google ignores all of them when they conflict.",
    recommendation: "Keep exactly one canonical tag per page.",
  },
  "canonical-points-elsewhere": {
    title: "Canonical points to another URL",
    description: "These pages say the official version is a different URL, so they won't be indexed themselves.",
    recommendation: "Make sure the canonical is right. Common mistakes: a canonical hard-coded to the home page or to http://.",
  },
  "canonical-broken": {
    title: "Canonical points to a page with an error",
    description: "The declared canonical URL responds with an error or a redirect.",
    recommendation: "The canonical should point to a URL that responds with 200 directly.",
  },
  "canonical-cross-domain": {
    title: "Canonical to another domain",
    description: "The canonical points to a different domain: this page will no longer be indexed on your site.",
    recommendation: "Only use cross-domain canonicals for content you syndicate on purpose.",
  },
  "thank-you-indexable": {
    title: "Thank-you page open to Google",
    description:
      "The page shown after a form or purchase (\"thank you\") can be indexed. It offers nothing to searchers and, if conversions are measured by visits to it, people arriving from Google show up as fake conversions.",
    recommendation: "Add <meta name=\"robots\" content=\"noindex\"> to that page and remove it from the sitemap.",
  },

  // ---------- on-page ----------
  "title-missing": {
    title: "Pages without a <title>",
    description: "The title is the main text of the Google result and a strong relevance signal.",
    recommendation: "Write a unique, descriptive title of 30 to 60 characters, with the main keyword near the start.",
  },
  "title-too-long": {
    title: `Long titles (> ${LIMITS.titleMax} characters)`,
    description:
      "Google cuts the title in results by width (about 600 pixels, roughly 60 characters) and sometimes rewrites it. Anything past that may not show. It isn't an error: just make sure the start of the title says what matters.",
    recommendation: `Keep the most important part in the first ${LIMITS.titleMax} characters. If the rest is just the site name, that's fine.`,
  },
  "title-too-short": {
    title: `Titles too short (< ${LIMITS.titleMin} characters)`,
    description: "Very short titles waste space that could describe the page.",
    recommendation: "Include the main keyword and something that sets you apart (brand, location, benefit).",
  },
  "title-duplicate": {
    title: "Duplicate titles",
    description: "Several pages use the same title, which leaves Google unsure which one to show.",
    recommendation: "Give each page a unique title that describes its specific content.",
  },
  "title-multiple": {
    title: "More than one <title> on the page",
    description: "The page has more than one <title> tag; only the first one counts.",
    recommendation: "Keep a single <title> tag in the <head>.",
  },
  "meta-description-missing": {
    title: "Pages without a meta description",
    description: "Without a meta description, Google builds the result snippet on its own, usually with less pull to get the click.",
    recommendation: `Write a unique description of ${LIMITS.descMin} to ${LIMITS.descMax} characters with a call to action.`,
  },
  "meta-description-length": {
    title: "Meta description too short or too long",
    description: `The description has fewer than ${LIMITS.descMin} or more than ${LIMITS.descMax} characters. Google cuts the snippet by screen width and often writes its own from the page text; very short descriptions are usually replaced.`,
    recommendation: `If you want to control the snippet, write ${LIMITS.descMin} to ${LIMITS.descMax} characters with the key point first.`,
  },
  "meta-description-duplicate": {
    title: "Duplicate meta descriptions",
    description: "Several pages share the same meta description.",
    recommendation: "Write a specific description for each page.",
  },
  "h1-missing": {
    title: "Pages without an H1",
    description: "The H1 tells visitors and Google what the page is mainly about.",
    recommendation: "Add a single H1 that sums up the page content.",
  },
  "h1-multiple": {
    title: "More than one H1 on the page",
    description: "The page has more than one H1. Google (John Mueller) has said this isn't a problem: it understands pages with several H1s. It's only an organization tip.",
    recommendation: "If you like, use one H1 for the main topic and H2/H3 for sections. No need to change it just for Google.",
  },
  "heading-level-skip": {
    title: "Heading hierarchy skips levels",
    description: "The page skips heading levels (e.g. H1 straight to H3). It doesn't affect Google; it's an accessibility good practice for people using screen readers.",
    recommendation: "Follow the H1 > H2 > H3 order without skipping levels.",
  },
  "thin-content": {
    title: `Little text (< ${LIMITS.thinWords} words)`,
    description:
      "These pages have little text in the HTML. Google says word count isn't a ranking factor, so it isn't an error: check whether the page answers what visitors are looking for. It's normal on contact, login and gallery pages.",
    recommendation: "On the pages that should show up on Google, check that the text explains the topic well (what it is, who it's for, price, common questions).",
  },
  "img-missing-alt": {
    title: "Images without an alt attribute",
    description: "Images without alt are invisible to screen readers and to Google Image search.",
    recommendation: "Add a descriptive alt to content images and alt=\"\" to decorative images.",
  },

  // ---------- links ----------
  "broken-internal-links": {
    title: "Broken internal links",
    description: "Links within the site lead to pages that don't exist or fail.",
    recommendation: "Fix the href to the correct URL or remove the link. If the page moved, set up a 301.",
  },
  "broken-external-links": {
    title: "Broken external links",
    description: "Links to other sites return an error or don't respond.",
    recommendation: "Update to a source that works or remove the link.",
  },
  "nofollow-internal-links": {
    title: "Internal links with nofollow",
    description: "Pages use rel=\"nofollow\" on links to their own site, which stops relevance from flowing internally.",
    recommendation: "Remove nofollow from internal links; to keep pages out of Google, use noindex on them.",
  },
  "no-internal-links": {
    title: "Pages without internal links",
    description: "These pages don't link to any other page on the site (a dead end for visitors and bots).",
    recommendation: "Add navigation, breadcrumbs or related links.",
  },

  // ---------- performance ----------
  "slow-ttfb": {
    title: `Slow server (TTFB > ${PERF_LIMITS.ttfbMs} ms)`,
    description: "The server takes a while to start responding, delaying everything that comes after (LCP included).",
    recommendation: "Use page caching/a CDN, optimize database queries and check your hosting.",
  },
  "large-html": {
    title: "HTML too large (> 300 KB compressed)",
    description: "The page's HTML is over 300 KB even compressed (much more once uncompressed). Phones spend time reading this document and building the page before showing everything.",
    recommendation: "Remove excessive inline CSS/JS, large JSON data embedded in the page and repeated markup; paginate long lists.",
  },
  "no-compression": {
    title: "HTML without compression (gzip/brotli)",
    description: "The server sends HTML uncompressed, using up to 70% more bandwidth.",
    recommendation: "Turn on gzip or brotli on the server or CDN.",
  },
  "img-lazy-missing": {
    title: "Many images without lazy loading",
    description: "Pages with more than 10 images without loading=\"lazy\" load everything at once.",
    recommendation: "Add loading=\"lazy\" to images below the fold.",
  },
  "inline-media-bloat": {
    title: "Large inline SVG or base64 image in HTML",
    description: "Very large inline SVGs or base64 images bloat the initial HTML and cannot be cached separately.",
    recommendation: "Move heavy inline SVGs and base64 images to external cacheable files (.svg, .webp or .avif).",
  },

  // ---------- structured data ----------
  "structured-data-invalid": {
    title: "JSON-LD with a syntax error",
    description: "<script type=\"application/ld+json\"> blocks with invalid JSON are ignored entirely by Google.",
    recommendation: "Validate the JSON (commas, quotes) in Google's Rich Results Test.",
  },
  "structured-data-missing": {
    title: "Pages without structured data",
    description: "Without schema.org (JSON-LD, or microdata that describes the content), the page misses out on rich results (stars, breadcrumbs, product).",
    recommendation: "Add JSON-LD of the right type: Organization/WebSite on the home page, Article, Product, BreadcrumbList...",
  },
  "structured-data-no-organization": {
    title: "Home page without Organization/WebSite",
    description: "The home page doesn't declare Organization, LocalBusiness or WebSite, which help Google build the brand's knowledge panel.",
    recommendation: "Add Organization JSON-LD (name, logo, social profiles) and WebSite to the home page.",
  },

  // ---------- security ----------
  "not-https": {
    title: "Site without HTTPS",
    description: "Pages served over http:// are marked \"Not secure\" by Chrome, and HTTPS is a ranking factor.",
    recommendation: "Install a TLS certificate (e.g. Let's Encrypt) and redirect all http:// to https:// with a 301.",
  },
  "mixed-content": {
    title: "Mixed content (http inside https)",
    description: "HTTPS pages load resources over http://, which the browser blocks or flags as insecure.",
    recommendation: "Change the resource URLs to https://.",
  },
  "no-hsts": {
    title: "No HSTS header",
    description: "Without Strict-Transport-Security, the first visit over http:// can be intercepted.",
    recommendation: "Send \"Strict-Transport-Security: max-age=31536000; includeSubDomains\".",
  },

  // ---------- mobile ----------
  "viewport-missing": {
    title: "No meta viewport",
    description: "Without <meta name=\"viewport\">, phones render the page as a shrunken desktop page. Google indexes the mobile version.",
    recommendation: "Add <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.",
  },
  "viewport-not-responsive": {
    title: "Non-responsive viewport",
    description: "The meta viewport exists but doesn't use width=device-width (or sets a fixed width in pixels). Phones show the page at desktop width, shrunk down.",
    recommendation: "Use <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.",
  },
  "viewport-zoom-blocked": {
    title: "Zoom blocked on phones",
    description: "The meta viewport prevents or limits zooming (user-scalable=no or maximum-scale below 2). People with low vision can't enlarge the text on their phone.",
    recommendation: "Remove user-scalable=no and maximum-scale from the meta viewport: <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.",
  },
  "html-lang-missing": {
    title: "Missing lang attribute on <html>",
    description: "Without lang, screen readers and translators don't know the page's language.",
    recommendation: "Add <html lang=\"en\"> (or the correct language).",
  },

  // ---------- site structure ----------
  "redirect-loop": {
    title: "Redirect loop",
    description: "These addresses redirect in a circle (A sends to B, which sends back to A) or take more than 10 hops. Nobody can open the page.",
    recommendation: "Review the redirect rules and make each old address go straight to a page that responds with 200.",
  },
  "meta-refresh-redirect": {
    title: "Meta refresh redirect",
    description: "The page uses <meta http-equiv=\"refresh\"> to send visitors to another address. Google treats this worse than a 301, and visitors see the page flash.",
    recommendation: "Replace the meta refresh with a server-side 301 redirect.",
  },
  "redirect-to-error": {
    title: "Redirect that ends in an error",
    description: "The address redirects, but the final page responds with an error. Visitors and Google hit a dead end.",
    recommendation: "Point the redirect to a page that exists and responds with 200.",
  },
  "soft-404": {
    title: "Missing page responds as if it existed (soft 404)",
    description: "We opened a made-up address on the site and it responded 200 instead of 404. Google may index empty pages and waste time crawling junk.",
    recommendation: "Set up the site to respond with a 404 status when the page doesn't exist (the error page can still look nice).",
  },
  "soft-404-redirect": {
    title: "Missing page redirects instead of returning 404",
    description: "We opened a made-up address on the site and it redirected to another page instead of responding 404. Google usually treats this as a soft 404, and visitors don't find out the page doesn't exist.",
    recommendation: "Make addresses that don't exist respond 404 (the error page can link to the home page and search). Only redirect old addresses that have an equivalent page.",
  },
  "www-duplicate": {
    title: "Site opens with and without www without redirecting",
    description: "The site responds on both addresses (with and without www) without sending one to the other. To Google, these are two sites with the same content.",
    recommendation: "Pick a main address and redirect the other one to it with a 301.",
  },
  "trailing-slash-duplicate": {
    title: "Same page with and without a trailing slash",
    description: "The same page opens at two addresses (with and without \"/\" at the end), without redirecting. This splits relevance between two copies.",
    recommendation: "Pick one format and redirect the other with a 301 (or use a canonical pointing to the chosen format).",
  },
  "robots-blocks-googlebot": {
    title: "robots.txt blocks Google",
    description: "There's a \"User-agent: Googlebot\" group with \"Disallow: /\". The site stays out of Google even if other bots are allowed.",
    recommendation: "Remove the \"Disallow: /\" from the Googlebot group.",
  },
  "robots-blocks-bing": {
    title: "robots.txt blocks Bing (and Copilot)",
    description: "robots.txt forbids Bingbot. Besides Bing, this removes the site from Copilot, DuckDuckGo and AI answers that use Bing's index.",
    recommendation: "Remove the \"Disallow: /\" from the Bingbot group.",
  },
  "robots-blocks-resources": {
    title: "robots.txt blocks CSS or JavaScript files",
    description: "Google needs to download the site's CSS and JavaScript to see the page the way visitors do. With them blocked, it may see the page unstyled or missing content.",
    recommendation: "Allow only the listed files in robots.txt (the rule blocking them is shown in the description), without touching the other rules.",
  },
  "robots-too-large": {
    title: "robots.txt too large",
    description: "Google only reads the first 500 KB of robots.txt; the rest is ignored.",
    recommendation: "Simplify the rules (use * and folders instead of listing file by file).",
  },
  "robots-invalid-lines": {
    title: "robots.txt has lines search engines don't understand",
    description: "Some lines in robots.txt don't follow the \"Field: value\" format or have a misspelled field name. They're ignored, so the rule you wanted may not apply.",
    recommendation: "Fix the listed lines. The fields Google uses are User-agent, Allow, Disallow and Sitemap.",
  },
  "sitemap-invalid": {
    title: "Sitemap in an invalid format",
    description: "The sitemap file exists, but it isn't in the XML format Google expects.",
    recommendation: "Regenerate the sitemap with a reliable plugin or generator and validate it in Google Search Console.",
  },
  "sitemap-too-large": {
    title: "Sitemap with more than 50,000 addresses",
    description: "Each sitemap file accepts at most 50,000 URLs. Above that, Google ignores the file.",
    recommendation: "Split it into several sitemaps and list them all in an index (sitemap index).",
  },
  "sitemap-other-host": {
    title: "Sitemap lists addresses from another domain",
    description: "The sitemap has URLs from another domain or subdomain. Google ignores those URLs.",
    recommendation: "Keep only this site's addresses in the sitemap, in their final form (https, with or without www, matching the site).",
  },
  "sitemap-http-urls": {
    title: "Sitemap lists http:// addresses on an https site",
    description: "The site is secure (https), but the sitemap sends Google to the old version (http).",
    recommendation: "Replace http:// with https:// in every sitemap URL.",
  },
  "sitemap-missing-pages": {
    title: "Indexable pages missing from the sitemap",
    description: "We found these pages by browsing the site, but they aren't in the sitemap. Google may take longer to find them.",
    recommendation: "Include every page that should appear on Google in the sitemap.",
  },
  "sitemap-repeated-urls": {
    title: "Repeated URLs in the sitemaps",
    description: "The same address appears more than once in the sitemaps. It doesn't break anything, but it points to a messy sitemap.",
    recommendation: "Keep each URL in a single sitemap.",
  },
  "sitemap-bad-lastmod": {
    title: "Sitemap with an invalid or future update date",
    description: "<lastmod> says when the page changed. Invalid or future dates make Google distrust every date in the sitemap.",
    recommendation: "Use dates in YYYY-MM-DD format and only update lastmod when the page really changes.",
  },
  "sitemap-lastmod-generated": {
    title: "Every sitemap date is the same and recent",
    description: "Almost every sitemap URL has the same update date (<lastmod>), from a few hours ago: it's when the sitemap was generated, not when each page changed. Google stops using dates that don't match reality.",
    recommendation: "Make each URL's <lastmod> the date of that page's last real change (or drop <lastmod> if you don't have that information).",
  },
  "sitemap-non-canonical": {
    title: "Sitemap lists pages whose canonical points elsewhere",
    description: "The sitemap asks Google to index pages that declare themselves a copy of another page (canonical). A contradictory signal for Google.",
    recommendation: "In the sitemap, list only the canonical version of each page.",
  },
  "sitemap-blocked-by-robots": {
    title: "Sitemap lists pages blocked in robots.txt",
    description: "The sitemap tells Google to index pages that robots.txt forbids it to crawl.",
    recommendation: "Remove these URLs from the sitemap or allow them in robots.txt.",
  },
  "orphan-pages": {
    title: "Orphan pages (no internal link points to them)",
    description: "These pages are in the sitemap, but none of the pages analyzed links to them in the HTML. Google gives little weight to pages without internal links.",
    recommendation: "Link each orphan page from the menu, categories or related pages.",
  },
  "deep-pages": {
    title: "Pages more than 3 clicks from the home page",
    description: "The more clicks from the home page, the less Google visits and values the page.",
    recommendation: "Bring important pages within 3 clicks: links in the menu, in categories or on the home page.",
  },
  "single-inlink": {
    title: "Pages with only one internal link pointing to them",
    description: "Among the pages analyzed, only one links to these. More internal links help Google understand they're important.",
    recommendation: "Add links to these pages from related content.",
  },
  "url-too-long": {
    title: "Addresses (URLs) too long",
    description: "URLs over 115 characters are hard to read and share, and they show up cut off on Google.",
    recommendation: "Use short, descriptive addresses with 3 to 5 words.",
  },
  "url-uppercase": {
    title: "URLs with uppercase letters",
    description: "To the server, /Page and /page can be different addresses: anyone who types or links the address in lowercase may land on a copy or an error.",
    recommendation: "Prefer lowercase letters in new URLs and make the lowercase version redirect (301) to the right address.",
  },
  "url-underscores": {
    title: "URLs with underscores (_)",
    description: "Google treats hyphens as word separators, but not underscores.",
    recommendation: "Use - instead of _ in new addresses (and redirect the old ones with a 301).",
  },
  "url-many-params": {
    title: "URLs with many parameters",
    description: "Addresses with several ?parameter=value pairs create almost endless combinations and waste crawling.",
    recommendation: "Use clean URLs for important pages and a canonical on filtered variations.",
  },
  "url-special-chars": {
    title: "URLs with spaces, accents or special characters",
    description: "Spaces and accented letters turn into codes like %20 and %C3%A7, which look ugly and sometimes break when shared.",
    recommendation: "Use only unaccented letters, numbers and hyphens in URLs.",
  },
  "url-double-slash": {
    title: "URLs with a double slash (//)",
    description: "Double slashes in the path usually come from badly built links and create copies of the same page.",
    recommendation: "Fix the links that produce // and redirect to the single-slash version.",
  },
  "url-session-id": {
    title: "URLs with a session ID",
    description: "Parameters like sessionid or PHPSESSID create a new address for every visit: Google sees thousands of copies.",
    recommendation: "Store the session in a cookie, not in the URL.",
  },
  "frames-used": {
    title: "Page built with frames",
    description: "Frames (<frameset>, <frame>) are outdated technology: Google doesn't tie the frame's content to the page.",
    recommendation: "Rebuild the page without frames.",
  },

  // ---------- indexing extras ----------
  "canonical-relative": {
    title: "Canonical with a relative address",
    description: "The canonical uses a relative path (e.g. /page). It works, but any configuration mistake turns into a wrong canonical across the whole site.",
    recommendation: "Use the full address in the canonical, with https:// and the domain.",
  },
  "canonical-http": {
    title: "Canonical points to the http:// version",
    description: "The page is https, but it tells Google the official version is the http one (not secure).",
    recommendation: "Replace http:// with https:// in the canonical.",
  },
  "canonical-to-noindex": {
    title: "Canonical points to a noindex page",
    description: "The canonical says \"that's the official version\", but that page asks not to be indexed. Result: neither one shows up on Google.",
    recommendation: "Point the canonical to an indexable page, or remove the noindex from the target page.",
  },
  "canonical-chain": {
    title: "Canonical chain",
    description: "The canonical points to a page whose own canonical points to a third page. Google may ignore all of them.",
    recommendation: "Point the canonical straight to the final version.",
  },
  "canonical-in-body": {
    title: "Canonical outside the <head>",
    description: "The canonical tag is in the page body. Google only honors a canonical that's in the <head>.",
    recommendation: "Move the <link rel=\"canonical\"> tag inside the <head>.",
  },
  "nofollow-page": {
    title: "Pages with meta robots nofollow",
    description: "The page asks Google not to follow any of its links. The linked pages lose strength.",
    recommendation: "Remove nofollow from the meta robots, unless it's intentional.",
  },
  "robots-directives-conflict": {
    title: "Contradictory indexing instructions",
    description: "The page sends opposite signals (e.g. \"index\" and \"noindex\" at the same time, in the meta robots and the X-Robots-Tag header). Google goes with the most restrictive one.",
    recommendation: "Keep a single, clear instruction per page.",
  },
  "noindex-linked-internally": {
    title: "Noindex pages linked a lot across the site",
    description:
      "These pages ask to stay out of Google, but the site links to them a lot (5 or more pages). If they're important pages, the noindex may be a mistake. If the noindex is on purpose, everything is fine.",
    recommendation: "Make sure the noindex is intentional. If it isn't, remove the noindex.",
  },
  "hreflang-invalid-code": {
    title: "hreflang with an invalid language code",
    description: "The hreflang language/country code is wrong (e.g. \"uk\" instead of \"en-GB\", or \"en-UK\" instead of \"en-GB\"). Google ignores the tag.",
    recommendation: "Use an ISO 639-1 language and, optionally, an ISO 3166-1 country: en-US, en-GB, es-ES, x-default.",
  },
  "hreflang-no-self": {
    title: "hreflang without the page itself",
    description: "The page's language list doesn't include the page itself. Google asks each page to list itself along with the versions in other languages.",
    recommendation: "Include an hreflang tag pointing to the page itself, with its own language.",
  },
  "hreflang-no-return": {
    title: "hreflang without a return link",
    description: "Page A points to its version B in another language, but B doesn't point back to A. Without confirmation from both sides, Google ignores the pair.",
    recommendation: "Each language version should list all the others, including the one pointing back.",
  },
  "hreflang-no-x-default": {
    title: "hreflang without x-default",
    description: "The default version (x-default) is missing. It's used for people who speak a language the site doesn't offer.",
    recommendation: "Add <link rel=\"alternate\" hreflang=\"x-default\" href=\"...\"> pointing to the main version.",
  },
  "hreflang-broken-target": {
    title: "hreflang points to a page with an error or redirect",
    description: "One of the listed language versions responds with an error (404, 410 or 5xx) or redirects. Google discards that pair.",
    recommendation: "Point each hreflang to the final URL, which responds with 200.",
  },
  "hreflang-to-noindex": {
    title: "hreflang points to a noindex page",
    description:
      "The page lists, as its version in another language, a page that asks not to be indexed (noindex). Google doesn't show noindex pages, so that language pair doesn't work.",
    recommendation: "Point hreflang only to indexable versions, or remove the noindex from the translated version if it should show up on Google.",
  },
  "hreflang-relative": {
    title: "hreflang with a relative address",
    description: "Google requires the full address (with https:// and the domain) in hreflang tags.",
    recommendation: "Replace relative paths with full URLs.",
  },
  "hreflang-duplicate-lang": {
    title: "hreflang repeats the same language for different pages",
    description: "The same language code points to two different addresses. Google doesn't know which one to show.",
    recommendation: "Keep a single address per language code.",
  },
  "hreflang-lang-mismatch": {
    title: "hreflang language differs from the page language",
    description: "The page declares one language in hreflang and another in <html lang>.",
    recommendation: "Use the same language in both places.",
  },
  "html-lang-invalid": {
    title: "lang attribute with an invalid code",
    description: "<html lang> uses a code that doesn't exist (e.g. \"en_US\", \"english\"). Translators and screen readers get the language wrong.",
    recommendation: "Use \"en\" or \"en-US\" for English (or the correct ISO code).",
  },

  // ---------- content ----------
  "description-same-as-title": {
    title: "Meta description identical to the title",
    description: "The description repeats the title. Google shows two identical lines, wasting the space that convinces people to click.",
    recommendation: "Write a description that complements the title: benefit, proof and a call to action.",
  },
  "title-keyword-stuffing": {
    title: "Word repeated too often in the title",
    description: "The same word appears 3 or more times in the title. Google may rewrite the title, and visitors find it odd.",
    recommendation: "Use the main word once and round it out with benefits or the brand.",
  },
  "h1-too-long": {
    title: "Long H1 (> 70 characters)",
    description: "The page's main heading is over 70 characters. Google has no length limit for H1; this is only a readability tip, especially on phones.",
    recommendation: "If it reads awkwardly, sum up the H1 with the page's main idea. If it's clear, you can leave it.",
  },
  "h1-duplicate": {
    title: "Same H1 on several pages",
    description: "Different pages use exactly the same H1. Google may think they're about the same thing.",
    recommendation: "Give each page an H1 that describes its specific topic.",
  },
  "empty-headings": {
    title: "Empty headings (H1-H6)",
    description: "The page has heading tags with no text, usually used just for spacing. They confuse screen readers and the page structure.",
    recommendation: "Remove the empty headings and use CSS for spacing.",
  },
  "h2-missing": {
    title: "Long text without any H2 subheading",
    description: "The page has more than 300 words and no H2. It isn't a Google rule, but subheadings help readers and AI tools find each part of the content.",
    recommendation: "Split the text into sections with H2s that say what each part is about.",
  },
  "duplicate-content": {
    title: "Duplicate content across pages",
    description: "These pages have exactly the same text. Google picks one and hides the others.",
    recommendation: "Rewrite the text on each page, merge the copies into one (with a 301) or use a canonical to the main one.",
  },
  "near-duplicate-content": {
    title: "Nearly identical pages",
    description:
      "The main content of these pages (not counting menu, header and footer) shares more than 90% of its text: little changes beyond the product or city name. Google tends to show only one.",
    recommendation: "Add original content to each page (details, photos, FAQs) or merge the pages.",
  },
  "lorem-ipsum": {
    title: "Placeholder text (lorem ipsum) live on the site",
    description: "The page's visible text still has the fake \"lorem ipsum\" text from the site template (examples inside code blocks don't count).",
    recommendation: "Replace the placeholder text with real content.",
  },
  "doctype-missing": {
    title: "Page without <!DOCTYPE html>",
    description: "Without the doctype, the browser switches to \"quirks mode\" and the page may look broken.",
    recommendation: "Put <!DOCTYPE html> on the first line of the HTML.",
  },
  "charset-missing": {
    title: "Character encoding not declared",
    description: "Without <meta charset=\"utf-8\">, accented letters and symbols may show up as garbled characters (\"mojibake\").",
    recommendation: "Put <meta charset=\"utf-8\"> right at the start of the <head>.",
  },
  "deprecated-html": {
    title: "Obsolete HTML tags",
    description: "The page uses tags that are no longer part of modern HTML (<font>, <center>, <marquee>...).",
    recommendation: "Replace them with modern HTML and CSS.",
  },
  "article-no-author": {
    title: "Articles without an identified author",
    description:
      "These articles don't say who wrote them: we found no author in the schema (JSON-LD or microdata), in meta name=\"author\", in an author link or in a byline (\"By Name\"). Google recommends making it clear who created the content.",
    recommendation: "Show the author's name with a link to a page about them, and declare \"author\" in the Article schema.",
  },
  "article-no-date": {
    title: "Articles without a publish date",
    description:
      "We found no date on these articles: not in the schema (datePublished or dateModified), not in article:published_time, not in a <time> tag or a \"Published on\" in the text. Without a date, readers can't tell whether the information is up to date.",
    recommendation: "Show the publish date (and update date) and declare datePublished in the Article schema.",
  },
  "no-about-page": {
    title: "No linked \"About\" page",
    description:
      "In the pages we analyzed, we couldn't find a link to a page that tells who is behind the site. It isn't a ranking factor, but it's a trust signal for visitors (and Google asks its quality raters to look for it).",
    recommendation: "Create an About page (story, team, address, company registration) and link it from the menu or footer.",
  },
  "no-contact-page": {
    title: "No linked contact page",
    description: "In the pages we analyzed, we couldn't find a contact link (page, email, phone or chat). Without a clear way to get in touch, visitors trust the site less.",
    recommendation: "Create a contact page (phone, email, address, chat) and link it from the menu or footer.",
  },
  "no-privacy-policy": {
    title: "No linked privacy policy",
    description:
      "In the pages we analyzed, we couldn't find a link to a privacy policy (on the site itself or on another company domain). Privacy laws require you to explain how visitors' personal data is used.",
    recommendation: "Publish a Privacy Policy and link it in the footer of every page.",
  },

  // ---------- links extras ----------
  "generic-anchor-text": {
    title: "Links with generic text (\"click here\", \"learn more\")",
    description: "Link text tells Google what the destination page is about. \"Click here\" says nothing.",
    recommendation: "Use text that describes the destination, e.g. \"see our sofa cleaning prices\".",
  },
  "too-many-links": {
    title: "Many links on the page (> 250)",
    description: "These pages have more than 250 links. Google has no per-page link limit and this is not an error; the tip is about usability: huge menus and footers make it hard to find what matters.",
    recommendation: "If the menus and footer are hard to use, trim them and group the rest into category pages. If the page is an index or site map, you can ignore this.",
  },
  "https-links-to-http": {
    title: "Internal links to the http:// version",
    description: "Secure (https) pages link to http addresses on the same site. Every click goes through a redirect and the browser may warn \"not secure\".",
    recommendation: "Change the links to https://.",
  },
  "links-to-dev-site": {
    title: "Links to a test environment or localhost",
    description: "The live site has links to development addresses (localhost, staging, test). For visitors, they're broken links.",
    recommendation: "Replace those links with the live site's addresses.",
  },
  "external-links-all-nofollow": {
    title: "All external links are nofollow",
    description: "Marking every outbound link as nofollow suggests the site doesn't trust any source. Editorial links don't need it.",
    recommendation: "Use nofollow (or sponsored/ugc) only on paid links, comment links or links you don't vouch for.",
  },
  "page-no-outgoing-links-to-sources": {
    title: "Long articles without any external source",
    description: "Long texts that cite no sources come across as less credible to readers, Google and AI tools.",
    recommendation: "Cite and link trustworthy sources (studies, official agencies, manufacturers) when you present data.",
  },

  // ---------- assets: loading ----------
  "render-blocking-scripts": {
    title: "Scripts blocking the page from showing",
    description: "The page loads 3 or more scripts in the <head> without async/defer. The browser stops everything to download and run each one, and visitors stare at a blank screen longer.",
    recommendation: "Add defer to scripts that don't need to run before the page appears, or move them to the end of the <body>.",
  },
  "too-many-scripts": {
    title: "Too many JavaScript files (> 25)",
    description: "Every script is one more request and more work for the phone.",
    recommendation: "Remove plugins and trackers you don't use and combine scripts where possible.",
  },
  "too-many-stylesheets": {
    title: "Too many CSS files (> 10)",
    description: "Each CSS file blocks rendering until it's downloaded.",
    recommendation: "Combine the CSS files and remove the ones from plugins you don't use.",
  },
  "large-inline-code": {
    title: "Too much code embedded in the HTML (> 100 KB)",
    description: "Scripts and styles written inside the HTML aren't cached and are downloaded again on every page.",
    recommendation: "Move the embedded code into external .js and .css files.",
  },
  "large-dom": {
    title: "Page with too many HTML elements (> 1,500)",
    description: "Pages with many elements can be slow to draw and respond to taps on low-end phones (INP). It isn't a ranking factor: only worth changing if the INP measured in PageSpeed is poor.",
    recommendation: "If INP is poor, simplify the layout: fewer nested divs, and load long lists in chunks.",
  },
  "slow-page-download": {
    title: "Page takes more than 3 seconds to download",
    description: "The page's HTML alone took more than 3 s to arrive. Add images and scripts, and visitors wait even longer.",
    recommendation: "Turn on page caching/a CDN and reduce the size of the HTML.",
  },
  "too-many-requests": {
    title: "Page loads more than 100 files",
    description: "Counting images, scripts and CSS, the page requests more than 100 files. That weighs on mobile connections.",
    recommendation: "Load images on demand (lazy), combine files and remove what isn't used.",
  },
  "large-js-file": {
    title: "Heavy JavaScript files (> 250 KB)",
    description: "Large scripts take long to download and freeze the phone while they run.",
    recommendation: "Split the code, remove libraries you don't use and turn on compression.",
  },
  "large-css-file": {
    title: "Heavy CSS files (> 100 KB)",
    description: "Large CSS delays the first render of the page.",
    recommendation: "Remove unused styles (from themes and plugins) and turn on compression.",
  },
  "uncompressed-assets": {
    title: "JavaScript and CSS without compression",
    description: "These files from your site arrive without gzip/brotli, using up to 70% more bandwidth.",
    recommendation: "Turn on gzip or brotli on the server or CDN for .js and .css.",
  },
  "no-browser-cache": {
    title: "Files not cached by the browser",
    description: "Images, scripts and CSS without a long cache are downloaded again on every visit.",
    recommendation: "Send Cache-Control: max-age=31536000 for static files with versioned names.",
  },
  "broken-js-css": {
    title: "Broken JavaScript or CSS files",
    description: "The page tries to load scripts or styles that don't exist. Parts of the site may not work or may show up unstyled.",
    recommendation: "Fix the file's address or remove the reference.",
  },

  // ---------- assets: images ----------
  "img-broken": {
    title: "Broken images",
    description: "The page shows images that no longer exist (404 error or server down). Visitors see a broken image icon.",
    recommendation: "Upload the image again, fix the address or remove the <img> tag.",
  },
  "img-too-heavy": {
    title: "Heavy images (> 200 KB)",
    description: "Large images are the main reason sites are slow on phones, and they hurt LCP (Core Web Vitals).",
    recommendation: "Resize to the displayed size and compress (WebP/AVIF, quality 75-80). Image plugins and CDNs can do this automatically.",
  },
  "img-legacy-format": {
    title: "Images in an old format (JPG/PNG/GIF)",
    description: "WebP and AVIF make the same image 25% to 50% lighter, and every current browser supports them.",
    recommendation: "Convert the images to WebP or AVIF (or turn on automatic conversion in your CDN).",
  },
  "img-no-dimensions": {
    title: "Images without width and height in the HTML",
    description: "These images have no width and height in the HTML and no size in the style attribute. If the site's CSS doesn't reserve their space, the page \"jumps\" when the image loads (hurting CLS).",
    recommendation: "Set width and height (the original size) on each <img>; CSS still keeps the image responsive. If your CSS already reserves the space (aspect-ratio in a class), you can ignore this.",
  },
  "img-first-lazy": {
    title: "Image at the top of the page is lazy-loaded",
    description: "The image that looks like the top banner has loading=\"lazy\". If it shows on the first screen, the browser only starts downloading it after everything else, and the largest element on the screen (LCP) takes longer.",
    recommendation: "If this image shows without scrolling, remove loading=\"lazy\" from it and add fetchpriority=\"high\". If it sits further down, you can ignore this.",
  },
  "img-not-responsive": {
    title: "Images without mobile versions (srcset)",
    description: "Without srcset, phones download the same huge image as desktops.",
    recommendation: "Use srcset/sizes or <picture> to serve smaller sizes on phones.",
  },
  "img-alt-too-long": {
    title: "Alt text too long (> 125 characters)",
    description: "Screen readers cut off very long alts, and Google may see it as keyword stuffing.",
    recommendation: "Describe the image in one short sentence.",
  },
  "img-alt-filename": {
    title: "Alt text that's just the file name",
    description: "Alts like \"IMG_2034.jpg\" or \"banner-final-2\" describe nothing to people who can't see the image, or to Google Images.",
    recommendation: "Replace it with a description of what the image shows.",
  },
  "img-empty-src": {
    title: "Images with an empty src",
    description: "There are <img src=\"\"> tags with no address and no srcset. It's invalid HTML: if the script that should fill in the image fails, visitors see the broken-image icon.",
    recommendation: "Fill in the src, use a placeholder (data-src for lazy loading) or remove the tag.",
  },

  // ---------- social ----------
  "og-title-missing": {
    title: "No og:title (title when shared)",
    description: "When someone shares the page on WhatsApp, Facebook or LinkedIn, the title comes from og:title. Without it, each network guesses.",
    recommendation: "Add <meta property=\"og:title\" content=\"...\"> to every page.",
  },
  "og-description-missing": {
    title: "No og:description (description when shared)",
    description: "The link preview on messaging apps and social networks is missing the sentence that convinces people to click.",
    recommendation: "Add <meta property=\"og:description\" content=\"...\">.",
  },
  "og-image-missing": {
    title: "No share image (og:image)",
    description: "Links shared without an image get far fewer clicks on WhatsApp, Facebook and LinkedIn.",
    recommendation: "Create a 1200x630 px image and declare it in <meta property=\"og:image\" content=\"https://...\">.",
  },
  "og-image-relative": {
    title: "og:image with a relative address",
    description: "Social networks only read the image if the address is complete (https://...). With a relative path, the preview shows no image.",
    recommendation: "Use the image's full URL in og:image.",
  },
  "og-url-mismatch": {
    title: "og:url differs from the page address",
    description: "og:url points to another address (sometimes the home page on every page). Likes and shares go to the wrong page.",
    recommendation: "Use the same address as the page's canonical in og:url.",
  },
  "og-type-missing": {
    title: "No og:type",
    description: "og:type says whether the page is a website, an article or a product. Without it, Facebook assumes \"website\" and ignores article data.",
    recommendation: "Use og:type=\"website\" on the home page and \"article\" on posts.",
  },
  "twitter-card-missing": {
    title: "No twitter:card (X/Twitter preview)",
    description: "Without the twitter:card tag, links on X show up as plain text, without a large image.",
    recommendation: "Add <meta name=\"twitter:card\" content=\"summary_large_image\">.",
  },
  "favicon-missing": {
    title: "No favicon (site icon)",
    description: "The icon shows in the browser tab and next to the site in Google's mobile results. Without it, a generic globe appears.",
    recommendation: "Create a square icon (at least 48x48) and declare it with <link rel=\"icon\" href=\"/favicon.png\">.",
  },

  // ---------- accessibility ----------
  "a11y-link-no-text": {
    title: "Links without text (unnamed icons)",
    description: "Links made only of an icon or an image without a description. Screen readers just say \"link\" and Google doesn't know where it leads.",
    recommendation: "Add aria-label=\"...\" to the link or an alt to the image inside it.",
  },
  "a11y-button-no-text": {
    title: "Buttons without a name",
    description: "Icon-only buttons (menu, search, close) without text or aria-label. Screen reader users can't tell what they do.",
    recommendation: "Add aria-label=\"Open menu\" (or whatever the button does) to each icon button.",
  },
  "a11y-input-no-label": {
    title: "Form fields without a label",
    description: "Fields without a <label> (placeholder only) don't tell screen readers what they ask for, and the placeholder disappears as the person types.",
    recommendation: "Connect each field to a <label for=\"id\">, or use aria-label.",
  },
  "a11y-iframe-no-title": {
    title: "Iframes without a title",
    description: "Embedded videos and maps (iframe) without a title don't tell screen readers what they contain.",
    recommendation: "Add title=\"Video: ...\" or title=\"Map: ...\" to each iframe.",
  },
  "a11y-positive-tabindex": {
    title: "Forced keyboard navigation order (tabindex > 0)",
    description: "A positive tabindex scrambles the order for people who navigate with the Tab key.",
    recommendation: "Use tabindex=\"0\" or \"-1\" and set the order through the HTML itself.",
  },
  "a11y-duplicate-ids": {
    title: "Repeated IDs on the page",
    description: "Two elements with the same id break form labels, anchors and scripts.",
    recommendation: "Make every id unique on the page.",
  },
  "a11y-no-main": {
    title: "No main region (<main>)",
    description: "The <main> tag marks where the main content is. Screen readers use it to skip the menu and header, and AI tools use it to find the text that matters.",
    recommendation: "Wrap the page's main content in <main>...</main>.",
  },

  // ---------- security extras ----------
  "http-not-redirected": {
    title: "The http:// version of the site doesn't redirect to https://",
    description: "People who type the address without https land on the insecure version, and Google sees two identical sites.",
    recommendation: "Redirect all http:// traffic to https:// with a 301.",
  },
  "cert-invalid": {
    title: "Invalid security certificate",
    description: "The browser doesn't trust the site's certificate (expired, for another domain or incomplete) and shows a warning screen before opening it.",
    recommendation: "Renew or reinstall the SSL certificate in your hosting control panel (Let's Encrypt is free).",
  },
  "cert-expiring": {
    title: "Security certificate expires in less than 21 days",
    description: "If the certificate expires, the site starts showing a \"not secure\" warning and loses visitors right away.",
    recommendation: "Renew the certificate or turn on automatic renewal with your host.",
  },
  "old-tls": {
    title: "Old security protocol (TLS 1.0/1.1)",
    description: "The server still uses a TLS version that browsers already consider insecure.",
    recommendation: "Turn on TLS 1.2 and 1.3 and disable the old versions on the server or CDN.",
  },
  "hsts-weak": {
    title: "HSTS with a short duration",
    description: "The HSTS header exists, but it lasts less than 6 months. The ideal is 1 year.",
    recommendation: "Use Strict-Transport-Security: max-age=31536000; includeSubDomains.",
  },
  "no-x-content-type-options": {
    title: "No X-Content-Type-Options header",
    description: "Without \"nosniff\", the browser may interpret files differently than intended, which opens the door to attacks.",
    recommendation: "Send X-Content-Type-Options: nosniff.",
  },
  "no-clickjacking-protection": {
    title: "Site can be embedded in other sites (clickjacking)",
    description: "Without X-Frame-Options or CSP frame-ancestors, another site can show yours inside an iframe and trick visitors.",
    recommendation: "Send X-Frame-Options: SAMEORIGIN (or Content-Security-Policy: frame-ancestors 'self').",
  },
  "no-csp": {
    title: "No Content-Security-Policy",
    description: "CSP limits where the page can load scripts from. Without it, an injected script runs freely.",
    recommendation: "Start with Content-Security-Policy-Report-Only and gradually restrict the sources.",
  },
  "no-referrer-policy": {
    title: "No Referrer-Policy",
    description: "The site doesn't declare a Referrer-Policy. Current browsers already use a safe default (other sites only get your domain, not the full address), so this is just an extra guarantee.",
    recommendation: "If you want to make it explicit, send Referrer-Policy: strict-origin-when-cross-origin.",
  },
  "server-version-exposed": {
    title: "Server reveals its software version",
    description: "The Server or X-Powered-By headers show the software and version (e.g. PHP/7.4). That helps anyone looking for known vulnerabilities.",
    recommendation: "Hide the version (expose_php = Off in PHP, server_tokens off in Nginx, ServerTokens Prod in Apache).",
  },
  "insecure-cookies": {
    title: "Cookies without the Secure flag",
    description: "The site sets cookies without Secure on an https page. They can leak if someone visits the http version.",
    recommendation: "Add Secure; HttpOnly; SameSite=Lax to the cookies.",
  },
  "password-over-http": {
    title: "Password field on a page without HTTPS",
    description: "The page asks for a password without a secure connection. Chrome shows \"Not secure\" and the password can be intercepted.",
    recommendation: "Turn on HTTPS across the whole site.",
  },
  "form-insecure-action": {
    title: "Form sends data to an http:// address",
    description: "The page is https, but the form sends the data to an insecure address. The browser warns the visitor.",
    recommendation: "Change the form's action to https://.",
  },
  "unsafe-target-blank": {
    title: "External links in a new tab without rel=\"noopener\"",
    description: "There are target=\"_blank\" links to other sites without rel=\"noopener\". Current browsers already protect your tab on these links by default; the risk is only in very old browsers.",
    recommendation: "To be safe in old browsers too, add rel=\"noopener\" to links that open in a new tab.",
  },
  "plugins-used": {
    title: "Content in a plugin (Flash, <object>, <embed>)",
    description: "Phones don't run plugins. The content disappears for visitors and for Google.",
    recommendation: "Replace it with HTML5 (video, image or a YouTube iframe).",
  },

  // ---------- schema ----------
  "schema-no-context": {
    title: "JSON-LD without the schema.org @context",
    description: "The structured data block doesn't declare \"@context\": \"https://schema.org\". Without it, Google doesn't recognize the types.",
    recommendation: "Start each JSON-LD block with \"@context\": \"https://schema.org\".",
  },
  "schema-invalid-date": {
    title: "Dates in an invalid format in structured data",
    description: "Dates like \"05/10/2024\" aren't understood. Schema requires the ISO format (2024-05-10).",
    recommendation: "Use dates in YYYY-MM-DD format (or YYYY-MM-DDTHH:MM:SS-05:00).",
  },
  "schema-rating-out-of-range": {
    title: "Rating outside the scale in structured data",
    description: "The rating (ratingValue) is higher than the maximum (bestRating, default 5) or lower than the minimum. Google ignores the stars.",
    recommendation: "Check ratingValue, bestRating and worstRating.",
  },
  "schema-breadcrumbs-missing": {
    title: "Inner pages without breadcrumbs",
    description: "Pages 2 or more clicks from the home page without BreadcrumbList. With breadcrumbs, Google shows the path (Home > Category > Page) in the result.",
    recommendation: "Add a BreadcrumbList JSON-LD with the page's path.",
  },
  "schema-article-missing": {
    title: "Posts without Article schema",
    description:
      "These pages are articles (og:type=article, a blog post or a publish date in the code), but they have no Article schema in JSON-LD or microdata. It helps Google and AI tools understand the author, date and topic.",
    recommendation: "Add BlogPosting JSON-LD with headline, image, datePublished and author.",
  },
  "schema-product-missing": {
    title: "Product pages without Product schema",
    description: "Pages that look like product pages don't have Product schema. Without it, price, stock and stars don't show on Google.",
    recommendation: "Add Product JSON-LD with name, image, offers (price, priceCurrency, availability).",
  },
  "schema-deprecated": {
    title: "Structured data Google no longer highlights",
    description:
      "Since 2023 Google shows the FAQ highlight only for government and health sites, and it stopped showing HowTo. The markup does no harm and is still valid; it just no longer brings the visual highlight on Google.",
    recommendation: "You can keep it (other search engines and AI tools still read it). Just don't count on the FAQ or how-to highlight on Google.",
  },
  "schema-org-no-sameas": {
    title: "Company without social profile links in the schema (sameAs)",
    description:
      "No company schema (Organization or similar) on the home page lists the official profiles (Instagram, LinkedIn...). It's optional; it helps Google and AI tools connect the site to the brand's profiles.",
    recommendation: "Add \"sameAs\": [\"https://instagram.com/...\", \"https://linkedin.com/company/...\"] to the Organization schema.",
  },
  "schema-org-no-logo": {
    title: "Company without a logo in the schema",
    description: "No Organization schema on the home page has \"logo\". Without it, Google may not show the brand's logo in results.",
    recommendation: "Add \"logo\": \"https://yoursite.com/logo.png\" (at least 112x112 px).",
  },
  "schema-article-wrong-type": {
    title: "Empty Article schema on a page that isn't an article",
    description:
      "The page declares an Article schema with no title (empty headline), but it isn't an article (it's the home page, a listing or a section page). The type doesn't match the page, and an Article with no title isn't used for any Google result.",
    recommendation: "Replace the Article with the right type (WebPage, CollectionPage or WebSite) or remove the block on those pages.",
  },
  "schema-type-missing": {
    title: "JSON-LD with \"type\" and no schema.org context",
    description:
      "A JSON-LD block uses \"type\" instead of \"@type\" and doesn't declare \"@context\": \"https://schema.org\". Without the context, \"type\" is just an ordinary field: Google doesn't recognize the type and ignores the block.",
    recommendation: "Replace \"type\" with \"@type\" and start the block with \"@context\": \"https://schema.org\".",
  },
  "schema-faq-not-visible": {
    title: "FAQ schema questions that don't appear on the page",
    description:
      "The FAQPage (or QAPage) JSON-LD has questions that aren't in the page's text. Google's rule is that all marked-up content must be visible to the visitor; marking up hidden content can remove the site from rich results.",
    recommendation: "Show the same questions and answers from the JSON-LD on the page (an accordion is fine), or remove from the schema the ones that aren't on the page.",
  },
  "schema-structure-invalid": {
    title: "JSON-LD with the wrong structure",
    description:
      "A JSON-LD block is built in a way Google doesn't read as expected: \"@type\" and \"@graph\" in the same top-level object (the type is left dangling and the @graph items may be ignored), or an ItemList without \"itemListElement\" (a list with no items).",
    recommendation: "Use \"@graph\" with only \"@context\" in the top-level object and put each type as an item inside it. In an ItemList, list the items in \"itemListElement\" (ListItem with position and url).",
  },

  // ---------- AI search ----------
  "ai-search-bots-blocked": {
    title: "robots.txt blocks AI search bots",
    description: "robots.txt forbids bots that ChatGPT, Perplexity or Claude use to fetch pages when answering. The site stops being cited in those answers.",
    recommendation: "Allow these bots in robots.txt (you can keep blocking training bots like GPTBot).",
  },
  "ai-training-bots-blocked": {
    title: "robots.txt blocks AI training bots",
    description: "The site blocks bots that collect content to train AI models. It's a valid choice and it doesn't remove the site from answers that use search.",
    recommendation: "Keep it if it's intentional: blocking these bots doesn't remove the site from answers that use search or from Google Search. If you prefer to allow training, allow GPTBot, ClaudeBot and the Google-Extended control.",
  },
  "llms-txt-missing": {
    title: "No /llms.txt (optional)",
    description:
      "llms.txt is a proposed plain-text summary of the site for AI tools. None of the big ones (Google, OpenAI, Anthropic) has confirmed using it to fetch or cite sites, and Google has said it doesn't. It's cheap to have, but it doesn't change how the site shows up.",
    recommendation: "If you like, create /llms.txt with the company name, one sentence on what it does and a list of the main pages. It isn't a priority.",
  },
  "llms-txt-invalid": {
    title: "/llms.txt not in the expected format",
    description: "The file exists, but it doesn't follow the proposed format (a \"# Name\" title on the first line and Markdown links). Since llms.txt is optional, this is only a tip.",
    recommendation: "Start with \"# Company name\", then \"> summary\" and a list of links \"- [Page](https://...)\".",
  },
  "ai-nosnippet": {
    title: "Pages forbid snippets (nosnippet)",
    description: "With nosnippet or max-snippet:0, Google doesn't use the page in AI summaries (AI Overviews) or show the text below the link.",
    recommendation: "Remove nosnippet from the meta robots. To hide just one part, use data-nosnippet on that section.",
  },
  "ai-js-dependent": {
    title: "Content only appears with JavaScript",
    description:
      "The HTML the server sends has little or no text, and the page is assembled by JavaScript (there's an empty skeleton waiting for the content). AI crawlers (ChatGPT, Perplexity, Claude) generally don't run JavaScript and only see that little text; Google sees it, but later.",
    recommendation: "Turn on server-side rendering (SSR) or static generation (SSG) in the site's framework, or use a prerendering service.",
  },
  "h1-js-only": {
    title: "Main heading (H1) only appears after JavaScript",
    description:
      "The HTML the server sends has no H1, and the page is assembled by JavaScript. If the main heading shows up in the browser, it only appears after JavaScript runs: Google usually sees it, but AI crawlers that don't run JavaScript don't.",
    recommendation:
      "Open the page in a browser and check whether there's a main heading. If there is, make it come in the server's HTML (server-side rendering). If there isn't, add an H1 that sums up the page.",
  },
  "ai-long-blocks": {
    title: "Very long blocks of text without subheadings",
    description: "There are passages of more than 400 words in a row without any subheading. It isn't a Google rule; it's a tip: text split under clear subheadings is easier to read and for AI tools to quote.",
    recommendation: "Break the text into sections with H2/H3s that ask a question and answer it right below, in 2 to 4 sentences.",
  },
  "ai-outdated-content": {
    title: "Articles not updated in more than 2 years",
    description:
      "Going by the declared date, these articles haven't been updated in more than 2 years. Content that doesn't change (history, concepts) doesn't need a new date; on topics that change (prices, laws, technology), old information loses ground to recent information.",
    recommendation: "If the topic changed, review the data, update the text and the modification date (dateModified). Don't change just the date.",
  },
  "ai-no-entity-schema": {
    title: "Site doesn't tell AI tools who the company is",
    description: "No page declares Organization or LocalBusiness with a name and website. That's how AI tools connect the site to the brand when someone asks about it.",
    recommendation: "Add Organization (or LocalBusiness) JSON-LD to the home page, with name, url, logo and sameAs.",
  },
  "ai-thin-indexable": {
    title: "Few pages with long text",
    description: "Less than a third of the indexable pages we analyzed have 300 words or more. Length isn't a rule; it's a tip: AI tools tend to cite pages that fully answer the question.",
    recommendation: "Create pages that answer your customers' questions, with 300+ words and clear subheadings.",
  },
  "llms-txt-broken-links": {
    title: "/llms.txt points to pages with errors or noindex",
    description: `We tested up to ${LLMS_TXT_MAX_LINKS} of the site's own links listed in /llms.txt: some return an error (4xx/5xx) or have noindex. An AI tool that follows the file lands on a page that doesn't exist or that the site asked not to index.`,
    recommendation: "Fix or remove from /llms.txt the broken links and the ones to noindex pages. List only pages that are live and that you want to see cited.",
  },
  "ai-question-unanswered": {
    title: "Question subheadings with no answer right below",
    description: `There are H2/H3s that ask a question, but the text before the next subheading has fewer than ${ANSWER_MIN_WORDS} words. It isn't a Google rule; it's a tip: AI tools quote the passage right below the question, and without a direct answer there they look at another site.`,
    recommendation: "Right below each question, answer directly in 2 to 4 sentences (40 to 60 words) and only then go into detail.",
  },

  // ---------- PageSpeed / Lighthouse ----------
  "cwv-failing": {
    title: "Failing Core Web Vitals (real users)",
    description: "According to real visitor data from Chrome, the home page is poor on at least one of the three metrics Google uses in rankings (LCP, INP or CLS).",
    recommendation: "Start with the speed items in this report: main image, JavaScript and elements that jump around.",
  },
  "lab-performance-low": {
    title: "Google speed score below 50 on mobile",
    description: "PageSpeed Insights gave the home page a low mobile performance score.",
    recommendation: "Tackle heavy images, unused JavaScript and render-blocking files first.",
  },
  "lh-render-blocking": {
    title: "Files delaying the first render",
    description: "CSS and scripts loaded before the content keep the page blank.",
    recommendation: "Defer scripts with defer, load non-essential CSS later and inline only the critical CSS.",
  },
  "lh-unused-javascript": {
    title: "JavaScript downloaded but not used",
    description: "A good share of the downloaded JavaScript isn't used on this page.",
    recommendation: "Remove plugins and libraries you don't use and load scripts only on the pages that need them.",
  },
  "lh-unused-css": {
    title: "CSS downloaded but not used",
    description: "The page downloads styles it doesn't apply (common with themes and page builders).",
    recommendation: "Remove CSS from disabled plugins and use \"remove unused CSS\" tools.",
  },
  "lh-unminified": {
    title: "JavaScript or CSS not minified",
    description: "Files with leftover whitespace and comments are bigger than they need to be.",
    recommendation: "Turn on minification in your cache plugin, build or CDN.",
  },
  "lh-text-compression": {
    title: "Text files without compression (measured by Google)",
    description: "Google measured text files (HTML, CSS, JS) being sent without gzip/brotli.",
    recommendation: "Turn on gzip or brotli on the server or CDN.",
  },
  "lh-cache-ttl": {
    title: "Short cache on static files (measured by Google)",
    description: "Images, CSS and JS with a short cache are downloaded again on every visit.",
    recommendation: "Use Cache-Control with a 1-year max-age on files with versioned names.",
  },
  "lh-redirects": {
    title: "Redirects slowing down the home page",
    description: "The home page goes through redirects before loading, each one adding time on mobile.",
    recommendation: "Point your links and ads straight to the final address.",
  },
  "lh-total-weight": {
    title: "Page too heavy for mobile",
    description: "All told, the page is several megabytes: slow on 4G and costly on a data plan.",
    recommendation: "Compress images and remove background videos and unnecessary scripts.",
  },
  "lh-bootup-time": {
    title: "JavaScript freezing the phone",
    description: "The phone spends seconds processing JavaScript, and the page doesn't respond to taps during that time (hurts INP).",
    recommendation: "Cut third-party scripts and defer what isn't needed during loading.",
  },
  "lh-third-party": {
    title: "Third-party scripts weighing down the page",
    description: "Chats, pixels, maps and widgets from other companies are slowing the page down.",
    recommendation: "Load widgets only when the visitor interacts (e.g. the chat when they click the button).",
  },
  "lh-font-display": {
    title: "Invisible text while the font loads",
    description: "Text stays hidden until the custom font downloads.",
    recommendation: "Use font-display: swap on your fonts (on Google Fonts, add &display=swap).",
  },
  "lh-legacy-javascript": {
    title: "Old or duplicated JavaScript",
    description: "The site sends compatibility code for old browsers, or the same library twice.",
    recommendation: "Update the build to target modern browsers and remove repeated libraries.",
  },
  "lh-preconnect": {
    title: "Connections to other domains opened late",
    description: "The page depends on other domains (fonts, CDN) and only connects to them when it needs them.",
    recommendation: "Add <link rel=\"preconnect\"> for the most important domains.",
  },
  "lh-layout-shifts": {
    title: "Elements that make the page jump",
    description: "Banners, ads or fonts change size after appearing and push the content around.",
    recommendation: "Reserve fixed space for banners and images and avoid inserting content above what's already shown.",
  },
  "lh-server-response": {
    title: "Slow server (measured by Google)",
    description: "Google measured the server taking too long to deliver the home page.",
    recommendation: "Use page caching and a CDN, and review your hosting.",
  },
  "lh-optimize-images": {
    title: "Images that could be much lighter",
    description: "Google found images that could be compressed with no visible loss.",
    recommendation: "Compress the images (quality 75-80) and use WebP/AVIF.",
  },
  "lh-modern-formats": {
    title: "Images not in a modern format (measured by Google)",
    description: "Converting to WebP or AVIF would save weight on this page.",
    recommendation: "Convert the images to WebP/AVIF or turn on automatic conversion in your CDN.",
  },
  "lh-offscreen-images": {
    title: "Offscreen images loaded right away",
    description: "Images visitors only see after scrolling are downloaded before they're needed.",
    recommendation: "Use loading=\"lazy\" on images below the first screen.",
  },
  "lh-responsive-images": {
    title: "Images larger than the space they're shown in",
    description: "Phones download images much larger than they display.",
    recommendation: "Serve different sizes with srcset/sizes.",
  },
  "lh-animated-gif": {
    title: "Heavy animated GIF",
    description: "Animated GIFs are huge. As a video (MP4/WebM), the same animation weighs a fraction of that.",
    recommendation: "Replace animated GIFs with <video autoplay muted loop playsinline>.",
  },
  "lh-lcp-image": {
    title: "Main image loading late",
    description: "The largest image on the first screen (the one that sets LCP) is discovered or downloaded late.",
    recommendation: "Remove lazy from it, use fetchpriority=\"high\" and, if it's a CSS background image, add <link rel=\"preload\">.",
  },
  "lh-image-aspect": {
    title: "Distorted or unsized images (measured by Google)",
    description: "Images shown at a different aspect ratio than the original, or without width/height.",
    recommendation: "Keep the original aspect ratio and set width and height.",
  },
  "lh-color-contrast": {
    title: "Low-contrast text",
    description: "Light text on a light background (or dark on dark) is hard to read, especially in sunlight and for people with low vision.",
    recommendation: "Raise the contrast to at least 4.5:1 (normal text). Tools like the WebAIM Contrast Checker help.",
  },
  "lh-aria": {
    title: "ARIA attributes used incorrectly",
    description: "Invalid accessibility attributes (aria-*) confuse screen readers more than they help.",
    recommendation: "Fix or remove the listed aria attributes.",
  },
  "lh-list-semantics": {
    title: "Lists built with the wrong HTML",
    description: "Lists with items outside <ul>/<ol> are read in a confusing way by screen readers.",
    recommendation: "Put each <li> inside a <ul> or <ol>.",
  },
  "lh-a11y-score": {
    title: "Google accessibility score below 90",
    description: "Google's Lighthouse gave the home page a low accessibility score.",
    recommendation: "Fix the accessibility items in this report: contrast, button and link names, form field labels.",
  },
  "lh-target-size": {
    title: "Buttons and links too small or too close together on mobile",
    description: "Tap targets smaller than 24 px, or too close together, make visitors tap the wrong thing.",
    recommendation: "Give buttons and links a tap area of at least 48x48 px with space between them.",
  },
  "lh-console-errors": {
    title: "JavaScript errors in the browser",
    description: "The page logs errors in the browser console. Parts of the site may not work for visitors.",
    recommendation: "Open the site, press F12 > Console and fix the errors listed.",
  },
  "lh-deprecated-apis": {
    title: "Browser features that will stop working",
    description: "The page uses features Chrome has marked as deprecated.",
    recommendation: "Update the libraries and plugins that use these features.",
  },
  "lh-intrusive-permissions": {
    title: "Location or notification request on page load",
    description: "Asking for permission as soon as the page opens annoys visitors, and many leave the site.",
    recommendation: "Ask for permission only after a visitor action (e.g. clicking \"Turn on alerts\").",
  },
};

export const CHECK_EN: Record<string, CheckText> = {
  ...BASE,
  ...Object.fromEntries(
    Object.entries(CWV_EN).map(([id, c]) => [id, { title: c.title, description: `${c.what} Good is ${c.good}.`, recommendation: c.recommendation }]),
  ),
  ...Object.fromEntries(
    Object.entries(SCHEMA_EN).map(([id, r]) => [
      `schema-${id}-incomplete`,
      {
        title: `${r.label} schema missing required fields`,
        description: `Google only shows the ${r.label} rich result when all required fields are present (${r.example}).`,
        recommendation: `Complete the JSON-LD with: ${r.example}. Test it at search.google.com/test/rich-results.`,
      },
    ]),
  ),
  // Article não tem campo obrigatório no Google, só recomendados (ver ARTICLE_RULE_TEXT em schema.ts)
  "schema-article-incomplete": {
    title: "Article schema missing recommended fields",
    description: `Google has no required field for Article, but recommends ${SCHEMA_EN.article.example}: they're what shows in the result (title, image, date and author).`,
    recommendation: `Complete the JSON-LD with: ${SCHEMA_EN.article.example}. Test it at search.google.com/test/rich-results.`,
  },
};
