import * as cheerio from "cheerio";
import type { FetchResult, PageData } from "./types";
import { isSameSite, resolveHref } from "./url";

/** Extrai de uma página HTML tudo o que os checks precisam. Checks não reparseiam HTML. */
export function parsePage(fetch: FetchResult, origin: string, depth: number): PageData {
  const contentType = fetch.headers["content-type"] ?? "";
  const isHtml = /text\/html|application\/xhtml/i.test(contentType) || (!contentType && /<html/i.test(fetch.body));
  const base: PageData = {
    url: fetch.finalUrl,
    fetch,
    isHtml,
    title: null,
    titleCount: 0,
    metaDescription: null,
    metaDescriptionCount: 0,
    metaRobots: null,
    xRobotsTag: fetch.headers["x-robots-tag"] ?? null,
    canonical: null,
    canonicalCount: 0,
    lang: null,
    viewport: null,
    headings: [],
    links: [],
    images: [],
    jsonLd: [],
    hasMicrodata: false,
    hreflang: [],
    mixedContent: [],
    wordCount: 0,
    depth,
  };
  if (!isHtml || !fetch.body) return base;

  const $ = cheerio.load(fetch.body);
  const pageUrl = fetch.finalUrl;
  const baseHref = $("base[href]").attr("href");
  const resolveBase = baseHref ? (resolveHref(baseHref, pageUrl) ?? pageUrl) : pageUrl;

  // ignora <title> dentro de SVG
  const titles = $("title").filter((_, el) => $(el).parents("svg").length === 0);
  base.titleCount = titles.length;
  base.title = titles.length ? titles.first().text().trim() : null;

  const descs = $('meta[name="description" i]');
  base.metaDescriptionCount = descs.length;
  base.metaDescription = descs.length ? (descs.first().attr("content") ?? "").trim() : null;

  const robots = $('meta[name="robots" i], meta[name="googlebot" i]')
    .map((_, el) => $(el).attr("content") ?? "")
    .get()
    .join(", ");
  base.metaRobots = robots || null;

  const canonicals = $('link[rel="canonical" i]');
  base.canonicalCount = canonicals.length;
  const canonHref = canonicals.first().attr("href");
  base.canonical = canonHref ? resolveHref(canonHref, resolveBase) : null;

  base.lang = $("html").attr("lang")?.trim() || null;
  base.viewport = $('meta[name="viewport" i]').attr("content")?.trim() || null;

  $("h1, h2, h3, h4, h5, h6").each((_, el) => {
    base.headings.push({ level: Number(el.tagName.slice(1)), text: $(el).text().replace(/\s+/g, " ").trim() });
  });

  const seenLinks = new Set<string>();
  $("a[href]").each((_, el) => {
    const url = resolveHref($(el).attr("href") ?? "", resolveBase);
    if (!url || seenLinks.has(url)) return;
    seenLinks.add(url);
    base.links.push({
      url,
      text: $(el).text().replace(/\s+/g, " ").trim().slice(0, 120),
      internal: isSameSite(url, origin),
      nofollow: /nofollow/i.test($(el).attr("rel") ?? ""),
    });
  });

  $("img").each((_, el) => {
    const src = $(el).attr("src") ?? $(el).attr("data-src") ?? "";
    base.images.push({ src: resolveHref(src, resolveBase) ?? src, alt: $(el).attr("alt") ?? null, lazy: $(el).attr("loading") === "lazy" });
  });

  $('script[type="application/ld+json" i]').each((_, el) => {
    const raw = $(el).text().trim();
    try {
      const data = JSON.parse(raw);
      const types = new Set<string>();
      const walk = (n: unknown) => {
        if (Array.isArray(n)) return n.forEach(walk);
        if (n && typeof n === "object") {
          const t = (n as Record<string, unknown>)["@type"];
          if (typeof t === "string") types.add(t);
          if (Array.isArray(t)) t.forEach((x) => typeof x === "string" && types.add(x));
          Object.values(n).forEach(walk);
        }
      };
      walk(data);
      base.jsonLd.push({ raw, valid: true, types: [...types] });
    } catch {
      base.jsonLd.push({ raw, valid: false, types: [] });
    }
  });
  base.hasMicrodata = $("[itemscope]").length > 0;

  $('link[rel="alternate" i][hreflang]').each((_, el) => {
    base.hreflang.push({ lang: $(el).attr("hreflang") ?? "", href: $(el).attr("href") ?? "" });
  });

  if (pageUrl.startsWith("https:")) {
    $("img[src], script[src], link[rel=stylesheet][href], iframe[src], video[src], audio[src], source[src]").each(
      (_, el) => {
        const v = $(el).attr("src") ?? $(el).attr("href") ?? "";
        if (/^http:\/\//i.test(v)) base.mixedContent.push(v);
      },
    );
  }

  $("script, style, noscript, template").remove();
  const text = $("body").text().replace(/\s+/g, " ").trim();
  base.wordCount = text ? text.split(" ").length : 0;
  return base;
}
