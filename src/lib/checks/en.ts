/**
 * English text for every check, by check id. Used by toIssue() when the report language is "en".
 * Missing ids fall back to the Portuguese text, so keep this in sync with the checks
 * (tests/i18n-checks.test.ts fails if a check has no English entry).
 *
 * This file must not import types.ts or any check file (types.ts imports it): only ./limits.
 */
import { LIMITS, PERF_LIMITS } from "./limits";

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

  // ---------- on-page ----------
  "title-missing": {
    title: "Pages without a <title>",
    description: "The title is the main text of the Google result and a strong relevance signal.",
    recommendation: "Write a unique, descriptive title of 30 to 60 characters, with the main keyword near the start.",
  },
  "title-too-long": {
    title: `Titles too long (> ${LIMITS.titleMax} characters)`,
    description: "Long titles get cut off with \"...\" in search results.",
    recommendation: `Shorten to ${LIMITS.titleMax} characters or less, keeping the key information at the start.`,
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
    title: "Meta description length outside the ideal range",
    description: `Descriptions under ${LIMITS.descMin} or over ${LIMITS.descMax} characters tend to be ignored or cut off.`,
    recommendation: `Adjust to ${LIMITS.descMin}-${LIMITS.descMax} characters.`,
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
    description: "Several H1s blur what the page's main topic is.",
    recommendation: "Use one H1 and organize subheadings with H2/H3.",
  },
  "heading-level-skip": {
    title: "Heading hierarchy skips levels",
    description: "The page skips heading levels (e.g. H1 straight to H3), which hurts structure and accessibility.",
    recommendation: "Follow the H1 > H2 > H3 order without skipping levels.",
  },
  "thin-content": {
    title: `Thin content (< ${LIMITS.thinWords} words)`,
    description: "Pages with little text have a hard time ranking. This can be normal for contact or login pages.",
    recommendation: "Expand the content of the pages that are supposed to rank.",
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
    title: "HTML too heavy (> 300 KB)",
    description: "Large HTML documents take longer to download and process, especially on phones.",
    recommendation: "Remove excessive inline CSS/JS, embedded data and unnecessary markup.",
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

  // ---------- structured data ----------
  "structured-data-invalid": {
    title: "JSON-LD with a syntax error",
    description: "<script type=\"application/ld+json\"> blocks with invalid JSON are ignored entirely by Google.",
    recommendation: "Validate the JSON (commas, quotes) in Google's Rich Results Test.",
  },
  "structured-data-missing": {
    title: "Pages without structured data",
    description: "Without schema.org, the page misses out on rich results (stars, FAQ, breadcrumbs, product).",
    recommendation: "Add JSON-LD of the right type: Organization/WebSite on the home page, Article, Product, BreadcrumbList, FAQPage...",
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
    description: "The meta viewport exists but doesn't use width=device-width, or it blocks zooming.",
    recommendation: "Use width=device-width, initial-scale=1 and don't use user-scalable=no / maximum-scale=1.",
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
    title: "Noindex pages receiving many internal links",
    description: "These pages ask to stay out of Google, but the site links to them a lot. That's strength that could go to pages that rank.",
    recommendation: "Make sure the noindex is intentional. If it is, link to them less; if not, remove the noindex.",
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
    description: "One of the listed language versions responds with an error or redirects. Google discards that pair.",
    recommendation: "Point each hreflang to the final URL, which responds with 200.",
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
    description: "<html lang> uses a code that doesn't exist (e.g. \"uk\" for English, \"english\"). Translators and screen readers get the language wrong.",
    recommendation: "Use \"en\" or \"en-US\" for English (or the correct ISO code).",
  },

  // ---------- content ----------
  "title-same-as-h1": {
    title: "Title identical to the H1",
    description: "The <title> and the H1 are identical. That's a missed chance to use keyword variations (one for Google, another for people already on the page).",
    recommendation: "Keep the same topic, but word the title and the H1 differently.",
  },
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
    title: "H1 too long (> 70 characters)",
    description: "Very long main headings lose punch and are hard to read, especially on phones.",
    recommendation: "Sum up the H1 in 70 characters or less with the page's main idea.",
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
    description: "The page has more than 300 words and no H2. Subheadings help readers, Google and AI tools find each part of the content.",
    recommendation: "Split the text into sections with H2s that say what each part is about.",
  },
  "duplicate-content": {
    title: "Duplicate content across pages",
    description: "These pages have exactly the same text. Google picks one and hides the others.",
    recommendation: "Rewrite the text on each page, merge the copies into one (with a 301) or use a canonical to the main one.",
  },
  "near-duplicate-content": {
    title: "Nearly identical pages",
    description: "These pages share more than 90% of their text (little changes beyond the product or city name). Google tends to show only one.",
    recommendation: "Add original content to each page (details, photos, FAQs) or merge the pages.",
  },
  "low-text-ratio": {
    title: "Little text compared to code (< 10%)",
    description: "Almost all of the page's weight is code, not content. This usually means a heavy page with little useful text.",
    recommendation: "Remove unnecessary code and add more useful content to the page.",
  },
  "lorem-ipsum": {
    title: "Placeholder text (lorem ipsum) live on the site",
    description: "The published page still has the fake \"lorem ipsum\" text from the site template.",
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
    description: "Google and AI tools value content with a real author (experience and authority). These articles don't say who wrote them.",
    recommendation: "Show the author's name with a link to a page about them, and declare \"author\" in the Article schema.",
  },
  "article-no-date": {
    title: "Articles without a publish date",
    description: "Without a date, readers and Google can't tell whether the information is up to date.",
    recommendation: "Show the publish date (and update date) and declare datePublished in the Article schema.",
  },
  "no-about-page": {
    title: "No linked \"About\" page",
    description: "We couldn't find a link to a page that tells who is behind the site. It's one of the trust signals Google asks its quality raters to look for.",
    recommendation: "Create an About page (story, team, address, company registration) and link it from the menu or footer.",
  },
  "no-contact-page": {
    title: "No linked contact page",
    description: "We couldn't find a contact link. Sites without a clear way to get in touch earn less trust from visitors and from Google.",
    recommendation: "Create a contact page (phone, email, address, chat) and link it from the menu or footer.",
  },
  "no-privacy-policy": {
    title: "No linked privacy policy",
    description: "Privacy laws require you to explain how personal data is used, and a missing policy lowers trust from Google and visitors.",
    recommendation: "Publish a Privacy Policy and link it in the footer of every page.",
  },

  // ---------- links extras ----------
  "generic-anchor-text": {
    title: "Links with generic text (\"click here\", \"learn more\")",
    description: "Link text tells Google what the destination page is about. \"Click here\" says nothing.",
    recommendation: "Use text that describes the destination, e.g. \"see our sofa cleaning prices\".",
  },
  "too-many-links": {
    title: "Too many links on the page (> 250)",
    description: "With hundreds of links, each one passes little strength and visitors get lost.",
    recommendation: "Trim giant menus and footers; keep the links that are actually useful.",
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
    description: "Pages with lots of elements are slow to draw and to respond to taps, especially on phones (affects INP).",
    recommendation: "Simplify the layout: fewer nested divs, and load long lists in chunks.",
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
    description: "These files arrive without gzip/brotli, using up to 70% more bandwidth.",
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
    recommendation: "Resize to the displayed size and compress (WebP/AVIF, quality 75-80). On WordPress, plugins like Smush or ShortPixel do this automatically.",
  },
  "img-legacy-format": {
    title: "Images in an old format (JPG/PNG/GIF)",
    description: "WebP and AVIF make the same image 25% to 50% lighter, and every current browser supports them.",
    recommendation: "Convert the images to WebP or AVIF (or turn on automatic conversion in your CDN).",
  },
  "img-no-dimensions": {
    title: "Images without width and height set",
    description: "Without width and height, the page \"jumps\" when the image loads (hurting CLS, one of the Core Web Vitals) and visitors click the wrong thing.",
    recommendation: "Set width and height (the original size) on each <img>; CSS still keeps the image responsive.",
  },
  "img-first-lazy": {
    title: "First image on the page is lazy-loaded",
    description: "The first image (usually the banner) has loading=\"lazy\". It's the biggest thing on the screen and only starts downloading after everything else, delaying LCP.",
    recommendation: "Remove loading=\"lazy\" from the first image (and add fetchpriority=\"high\" to it).",
  },
  "img-not-responsive": {
    title: "Images without mobile versions (srcset)",
    description: "Without srcset, phones download the same huge image as desktops.",
    recommendation: "Use srcset/sizes or <picture> to serve smaller sizes on phones (WordPress already does this for images added in the editor).",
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
    title: "Images without an address (empty src)",
    description: "<img> tags without a src make the browser request the page itself again and show a broken space.",
    recommendation: "Fill in the src or remove the tag.",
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
    description: "Without this policy, the full address of your pages (with parameters) may be sent to other sites.",
    recommendation: "Send Referrer-Policy: strict-origin-when-cross-origin.",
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
    description: "target=\"_blank\" links to other sites without noopener let the destination site control your tab in older browsers.",
    recommendation: "Add rel=\"noopener\" to links that open in a new tab.",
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
    description: "Pages that look like blog articles don't have Article schema. It helps Google and AI tools understand the author, date and topic.",
    recommendation: "Add BlogPosting JSON-LD with headline, image, datePublished and author.",
  },
  "schema-product-missing": {
    title: "Product pages without Product schema",
    description: "Pages that look like product pages don't have Product schema. Without it, price, stock and stars don't show on Google.",
    recommendation: "Add Product JSON-LD with name, image, offers (price, priceCurrency, availability).",
  },
  "schema-deprecated": {
    title: "Structured data Google no longer shows",
    description: "Google stopped showing HowTo and now shows FAQ only for government and health sites. The code doesn't hurt, but it no longer brings the rich result.",
    recommendation: "Keep it if you like (AI tools still read it), but don't count on the visual highlight on Google.",
  },
  "schema-org-no-sameas": {
    title: "Company without social profile links in the schema (sameAs)",
    description: "The Organization schema doesn't list the official profiles (Instagram, LinkedIn...). Google and AI tools use them to confirm who the company is.",
    recommendation: "Add \"sameAs\": [\"https://instagram.com/...\", \"https://linkedin.com/company/...\"] to the Organization schema.",
  },
  "schema-org-no-logo": {
    title: "Company without a logo in the schema",
    description: "Without \"logo\" in the Organization schema, Google may not show the brand's logo in the knowledge panel and results.",
    recommendation: "Add \"logo\": \"https://yoursite.com/logo.png\" (at least 112x112 px).",
  },

  // ---------- AI search ----------
  "ai-search-bots-blocked": {
    title: "robots.txt blocks AI search bots",
    description: "robots.txt forbids bots that ChatGPT, Perplexity or Claude use to fetch pages when answering. The site stops being cited in those answers.",
    recommendation: "Allow these bots in robots.txt (you can keep blocking training bots like GPTBot).",
  },
  "ai-training-bots-blocked": {
    title: "robots.txt blocks AI training bots",
    description: "The site blocks bots that collect content to train AI models. It's a valid choice, but it lowers the chances of the models knowing your brand.",
    recommendation: "Keep it if it's intentional. If you want AI tools to know your brand, allow at least GPTBot and Google-Extended.",
  },
  "llms-txt-missing": {
    title: "No /llms.txt",
    description: "llms.txt is a plain-text summary of the site made for AI tools: who you are, what you offer and which pages matter. It's still new, but several tools already read it.",
    recommendation: "Create /llms.txt with the company name, one sentence on what it does and a list of the main pages.",
  },
  "llms-txt-invalid": {
    title: "/llms.txt not in the expected format",
    description: "The file exists, but it doesn't follow the expected format (a \"# Name\" title on the first line and Markdown links).",
    recommendation: "Start with \"# Company name\", then \"> summary\" and a list of links \"- [Page](https://...)\".",
  },
  "ai-nosnippet": {
    title: "Pages forbid snippets (nosnippet)",
    description: "With nosnippet or max-snippet:0, Google doesn't use the page in AI summaries (AI Overviews) or show the text below the link.",
    recommendation: "Remove nosnippet from the meta robots. To hide just one part, use data-nosnippet on that section.",
  },
  "ai-js-dependent": {
    title: "Content only appears with JavaScript",
    description: "The HTML the server sends is nearly empty: the text only appears after JavaScript runs. AI bots (ChatGPT, Perplexity, Claude) don't run JavaScript and see a blank page; Google sees it late.",
    recommendation: "Turn on server-side rendering (SSR) or static generation (SSG) in the site's framework, or use a prerendering service.",
  },
  "ai-long-blocks": {
    title: "Very long blocks of text without subheadings",
    description: "There are passages of more than 400 words in a row without any subheading. AI tools and Google prefer short answers under a clear heading (question-and-answer style).",
    recommendation: "Break the text into sections with H2/H3s that ask a question and answer it right below, in 2 to 4 sentences.",
  },
  "ai-outdated-content": {
    title: "Content not updated in more than 2 years",
    description: "Going by the declared date, these articles haven't been updated in more than 2 years. AI tools and Google favor recent information.",
    recommendation: "Review the data, update the text and the modification date (dateModified).",
  },
  "ai-no-entity-schema": {
    title: "Site doesn't tell AI tools who the company is",
    description: "No page declares Organization or LocalBusiness with a name and website. That's how AI tools connect the site to the brand when someone asks about it.",
    recommendation: "Add Organization (or LocalBusiness) JSON-LD to the home page, with name, url, logo and sameAs.",
  },
  "ai-thin-indexable": {
    title: "Few pages with enough content to be cited",
    description: "Less than a third of indexable pages have 300 words or more. AI tools cite pages that fully answer the question.",
    recommendation: "Create pages that answer your customers' questions, with 300+ words and clear subheadings.",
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
};
