import * as cheerio from "cheerio";
import type { FetchResult, PageData, SchemaNode } from "./types";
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

  base.hasDoctype = /^\s*(<!--[\s\S]*?-->\s*)*<!doctype\s+html/i.test(fetch.body);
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
    const $el = $(el);
    const src = $el.attr("src")?.trim() || $el.attr("data-src") || $el.attr("data-lazy-src") || $el.attr("data-original") || "";
    base.images.push({
      src: resolveHref(src, resolveBase) ?? src,
      alt: $el.attr("alt") ?? null,
      lazy: $el.attr("loading") === "lazy",
      hasDimensions: !!($el.attr("width") && $el.attr("height")) || /aspect-ratio|width\s*:.*height\s*:/i.test($el.attr("style") ?? ""),
      responsive: !!$el.attr("srcset") || $el.parents("picture").length > 0,
      inLink: $el.parents("a").length > 0,
      inChrome: $el.parents("header, nav, footer, [role=banner], [role=navigation]").length > 0,
    });
  });

  const schema: SchemaNode[] = [];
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
      collectSchema(data, schema, false);
    } catch {
      base.jsonLd.push({ raw, valid: false, types: [] });
    }
  });
  base.hasMicrodata = $("[itemscope]").length > 0;
  base.schema = schema.slice(0, 60);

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

  extractExtras($, base, pageUrl, resolveBase, origin, fetch);

  $("script, style, noscript, template").remove();
  const text = $("body").text().replace(/\s+/g, " ").trim();
  base.wordCount = text ? text.split(" ").length : 0;
  // dados embutidos em <script> (JSON do framework, analytics) não contam como "código de layout"
  const markupBytes = Math.max(1, fetch.bytes - (base.inlineScriptBytes ?? 0));
  base.textRatio = fetch.bytes ? Math.min(1, Buffer.byteLength(text) / markupBytes) : 0;
  base.loremIpsum = /lorem ipsum|dolor sit amet/i.test(text);
  const lower = text.toLowerCase();
  base.textHash = base.wordCount >= 30 ? fnv(lower, 0x811c9dc5).toString(16) : undefined;
  base.simhash = base.wordCount >= 50 ? simhash(lower) : undefined;
  // shell de app: contêiner de framework quase vazio, ou página praticamente sem texto e cheia de scripts
  base.jsShell =
    (base.wordCount < 60 && $("#root, #app, #__next, #__nuxt, [data-reactroot], app-root").length > 0) ||
    (base.wordCount < 15 && (base.scripts?.length ?? 0) >= 3);
  base.longestUnbrokenText = longestRun($);
  const years = [...text.matchAll(/\b(20[0-3]\d)\b/g)].map((m) => Number(m[1]));
  base.yearsMentioned = [...new Set(years)].slice(0, 20);
  return base;
}

const GENERIC_ANCHORS =
  /^(clique aqui|clique|aqui|saiba mais|leia mais|veja mais|mais|ver mais|acesse|link|confira|click here|here|read more|learn more|more)$/i;

/** Campos extras usados pelos checks de imagens, acessibilidade, redes sociais, IA e performance. */
function extractExtras(
  $: cheerio.CheerioAPI,
  base: PageData,
  pageUrl: string,
  resolveBase: string,
  origin: string,
  fetch: FetchResult,
) {
  const social: Record<string, string> = {};
  $('meta[property^="og:" i], meta[name^="og:" i], meta[name^="twitter:" i], meta[property^="twitter:" i], meta[property^="article:" i]').each(
    (_, el) => {
      const k = ($(el).attr("property") ?? $(el).attr("name") ?? "").toLowerCase();
      const v = ($(el).attr("content") ?? "").trim();
      if (k && !(k in social)) social[k] = v;
    },
  );
  base.social = social;
  base.publishedTime = social["article:published_time"] ?? null;
  base.modifiedTime = social["article:modified_time"] ?? null;
  base.author = $('meta[name="author" i]').attr("content")?.trim() || null;

  base.charset =
    $("meta[charset]").attr("charset")?.trim() ||
    $('meta[http-equiv="content-type" i]').attr("content")?.match(/charset=([\w-]+)/i)?.[1] ||
    (fetch.headers["content-type"] ?? "").match(/charset=([\w-]+)/i)?.[1] ||
    null;
  base.metaRefresh = $('meta[http-equiv="refresh" i]').attr("content")?.trim() || null;
  base.favicon = $('link[rel~="icon" i], link[rel="shortcut icon" i], link[rel="apple-touch-icon" i]').length > 0;

  const canon = $('link[rel="canonical" i]');
  base.canonicalRaw = canon.first().attr("href")?.trim() ?? null;
  // Next.js 15+ manda os metadados no corpo (streaming) para robôs que ele não conhece, mas entrega
  // no <head> para Googlebot e Bingbot: nesse caso não é problema.
  const nextStreaming = /self\.__next_f/.test(fetch.body);
  base.canonicalInBody = !nextStreaming && canon.filter((_, el) => $(el).parents("body").length > 0).length > 0;

  base.ampHtml = $('link[rel="amphtml" i]').attr("href") ?? null;
  const next = $('link[rel="next" i]').attr("href");
  const prev = $('link[rel="prev" i]').attr("href");
  base.relNext = next ? resolveHref(next, resolveBase) : null;
  base.relPrev = prev ? resolveHref(prev, resolveBase) : null;
  base.nosnippet = !!base.metaRobots && /nosnippet|max-snippet\s*:\s*0\b/i.test(base.metaRobots);

  const scripts: PageData["scripts"] = [];
  let inlineScriptBytes = 0;
  $("script").each((_, el) => {
    const $el = $(el);
    const src = $el.attr("src");
    const type = ($el.attr("type") ?? "").toLowerCase();
    if (!src) {
      if (!type || /javascript|module/.test(type)) inlineScriptBytes += $el.text().length;
      return;
    }
    const abs = resolveHref(src, resolveBase);
    if (!abs) return;
    scripts.push({
      src: abs,
      async: $el.attr("async") !== undefined,
      defer: $el.attr("defer") !== undefined,
      module: type === "module",
      inHead: $el.parents("head").length > 0,
    });
  });
  base.scripts = scripts;
  base.inlineScriptBytes = inlineScriptBytes;
  base.stylesheets = $('link[rel~="stylesheet" i][href]')
    .map((_, el) => {
      const href = resolveHref($(el).attr("href") ?? "", resolveBase);
      return href ? { href, inHead: $(el).parents("head").length > 0 } : null;
    })
    .get()
    .filter(Boolean) as { href: string; inHead: boolean }[];
  base.inlineStyleBytes = $("style")
    .map((_, el) => $(el).text().length)
    .get()
    .reduce((a: number, b: number) => a + b, 0);
  base.domElements = $("*").length;

  // links: sem texto, texto genérico, target=_blank inseguro, http interno numa página https
  const emptyLinks: string[] = [];
  const genericAnchors: string[] = [];
  const httpInternal: string[] = [];
  let unsafeBlank = 0;
  let outlinks = 0;
  $("a[href]").each((_, el) => {
    const $el = $(el);
    const href = $el.attr("href") ?? "";
    if (/^(#|javascript:)/i.test(href.trim())) return;
    outlinks++;
    const text = $el.text().replace(/\s+/g, " ").trim();
    const named =
      text ||
      $el.attr("aria-label")?.trim() ||
      $el.attr("title")?.trim() ||
      $el.attr("aria-labelledby") ||
      $el.find("img[alt]").filter((_, i) => !!$(i).attr("alt")?.trim()).length ||
      $el.find("svg title, [aria-label]").length;
    const abs = resolveHref(href, resolveBase);
    if (!named && abs) emptyLinks.push(abs);
    if (text && GENERIC_ANCHORS.test(text.replace(/[.!…»›→>]+$/, "").trim()) && abs) genericAnchors.push(`${text} → ${abs}`);
    const rel = ($el.attr("rel") ?? "").toLowerCase();
    if ($el.attr("target") === "_blank" && abs && !isSameSite(abs, origin) && !/noopener|noreferrer/.test(rel)) unsafeBlank++;
    if (pageUrl.startsWith("https:") && abs && abs.startsWith("http:") && isSameSite(abs, origin)) httpInternal.push(abs);
  });
  base.emptyLinks = [...new Set(emptyLinks)].slice(0, 50);
  base.genericAnchors = [...new Set(genericAnchors)].slice(0, 50);
  base.unsafeBlankLinks = unsafeBlank;
  base.httpInternalLinks = [...new Set(httpInternal)].slice(0, 50);
  base.outlinks = outlinks;

  // acessibilidade
  base.buttonsWithoutText = $("button, [role=button]").filter((_, el) => {
    const $el = $(el);
    return (
      !$el.text().trim() &&
      !$el.attr("aria-label")?.trim() &&
      !$el.attr("aria-labelledby") &&
      !$el.attr("title")?.trim() &&
      !$el.find("img[alt]").filter((_, i) => !!$(i).attr("alt")?.trim()).length &&
      !$el.find("svg title").length
    );
  }).length;
  const labelled = new Set($("label[for]").map((_, el) => $(el).attr("for")).get());
  base.inputsWithoutLabel = $("input, select, textarea").filter((_, el) => {
    const $el = $(el);
    const type = ($el.attr("type") ?? "text").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) return false;
    const id = $el.attr("id");
    return (
      !(id && labelled.has(id)) &&
      $el.parents("label").length === 0 &&
      !$el.attr("aria-label")?.trim() &&
      !$el.attr("aria-labelledby") &&
      !$el.attr("title")?.trim()
    );
  }).length;
  base.iframes = $("iframe").length;
  base.iframesWithoutTitle = $("iframe").filter((_, el) => !$(el).attr("title")?.trim() && !$(el).attr("aria-label")?.trim()).length;
  base.positiveTabindex = $("[tabindex]").filter((_, el) => Number($(el).attr("tabindex")) > 0).length;
  const ids = new Map<string, number>();
  $("[id]").each((_, el) => {
    const id = $(el).attr("id")!;
    ids.set(id, (ids.get(id) ?? 0) + 1);
  });
  base.duplicateIds = [...ids].filter(([, n]) => n > 1).map(([id]) => id).slice(0, 20);
  base.deprecatedTags = [...new Set($("font, center, marquee, blink, big, strike, tt, frame, applet, basefont").map((_, el) => el.tagName).get())];
  base.plugins = $("object, embed, applet").filter((_, el) => !/svg|pdf/i.test($(el).attr("type") ?? "")).length;
  base.framesets = $("frameset, frame").length;
  base.videos = $("video, iframe[src*='youtube'], iframe[src*='vimeo']").length;

  base.passwordForm = $("input[type=password]").length > 0;
  base.insecureFormAction =
    pageUrl.startsWith("https:") && $("form[action]").filter((_, el) => /^http:\/\//i.test($(el).attr("action") ?? "")).length > 0;
  base.hasMain = $("main, [role=main]").length > 0;
  base.hasNoscript = $("noscript").text().replace(/\s+/g, " ").trim().length > 40;
}

/** Achata um JSON-LD em nós com @type (inclui @graph e objetos aninhados). */
function collectSchema(n: unknown, out: SchemaNode[], ctx: boolean) {
  if (Array.isArray(n)) return n.forEach((x) => collectSchema(x, out, ctx));
  if (!n || typeof n !== "object") return;
  const o = n as Record<string, unknown>;
  const c = o["@context"];
  const hasCtx = ctx || (typeof c === "string" && /schema\.org/i.test(c)) || (typeof c === "object" && c !== null);
  const t = o["@type"];
  const types = typeof t === "string" ? [t] : Array.isArray(t) ? t.filter((x): x is string => typeof x === "string") : [];
  for (const type of types) out.push({ type: type.replace(/^https?:\/\/schema\.org\//, ""), props: o, hasContext: hasCtx });
  for (const [k, v] of Object.entries(o)) if (k !== "@context") collectSchema(v, out, hasCtx);
}

/** Maior sequência de palavras em parágrafos sem um subtítulo no meio. */
function longestRun($: cheerio.CheerioAPI): number {
  let best = 0;
  let run = 0;
  const scope = $("main, article").length ? $("main, article").first() : $("body");
  scope
    .find("h1, h2, h3, h4, h5, h6, p")
    .each((_, el) => {
      if (/^h\d$/i.test(el.tagName)) {
        run = 0;
        return;
      }
      run += $(el).text().trim().split(/\s+/).filter(Boolean).length;
      if (run > best) best = run;
    });
  return best;
}

function fnv(text: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Simhash de 64 bits (duas metades de 32) sobre trincas de palavras. */
export function simhash(text: string): [number, number] {
  const words = text.split(/\s+/).filter((w) => w.length > 1);
  const acc = new Array(64).fill(0);
  for (let i = 0; i + 2 < words.length; i++) {
    const sh = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
    const a = fnv(sh, 0x811c9dc5);
    const b = fnv(sh, 0x01234567);
    for (let bit = 0; bit < 32; bit++) {
      acc[bit] += (a >>> bit) & 1 ? 1 : -1;
      acc[bit + 32] += (b >>> bit) & 1 ? 1 : -1;
    }
  }
  let hi = 0;
  let lo = 0;
  for (let bit = 0; bit < 32; bit++) {
    if (acc[bit] > 0) lo |= 1 << bit;
    if (acc[bit + 32] > 0) hi |= 1 << bit;
  }
  return [lo >>> 0, hi >>> 0];
}

/** Bits diferentes entre dois simhash (0-64). */
export function hamming(a: [number, number], b: [number, number]): number {
  const pop = (x: number) => {
    let c = 0;
    while (x) {
      x &= x - 1;
      c++;
    }
    return c;
  };
  return pop((a[0] ^ b[0]) >>> 0) + pop((a[1] ^ b[1]) >>> 0);
}
