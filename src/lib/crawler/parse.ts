import * as cheerio from "cheerio";
import type { AnyNode, Element } from "domhandler";
import { ANSWER_MIN_WORDS } from "../checks/limits";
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
    // título feito só de imagem (logo) vale pelo alt, como o Google lê; svg vale pelo <title> ou aria-label
    const text =
      $(el).text().replace(/\s+/g, " ").trim() ||
      ($(el).find("img[alt]").first().attr("alt") ?? "").trim() ||
      ($(el).attr("aria-label") ?? $(el).find("[aria-label]").first().attr("aria-label") ?? "").trim();
    base.headings.push({ level: Number(el.tagName.slice(1)), text });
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

  const heroZone = heroZoneImages($);
  $("img").each((_, el) => {
    const $el = $(el);
    const src = $el.attr("src")?.trim() || $el.attr("data-src") || $el.attr("data-lazy-src") || $el.attr("data-original") || "";
    const absSrc = resolveHref(src, resolveBase) ?? src;
    const effective = effectiveImageSrc($, el);
    const priority = ($el.attr("fetchpriority") ?? "").trim().toLowerCase();
    base.images.push({
      src: absSrc,
      alt: $el.attr("alt") ?? null,
      lazy: $el.attr("loading") === "lazy",
      hasDimensions: reservesSpace($, el),
      responsive: !!$el.attr("srcset") || $el.parents("picture").length > 0,
      inLink: $el.parents("a").length > 0,
      inChrome: $el.parents("header, nav, footer, [role=banner], [role=navigation]").length > 0,
      effectiveSrc: effective ? (resolveHref(effective, resolveBase) ?? absSrc) : absSrc,
      emptySrc: isEmptySrc($, el),
      decorative: isDecorativeImage($, el),
      ...(priority && { fetchPriority: priority }),
      heroCandidate: heroZone.has(el) && couldBeHero($, el),
    });
  });
  base.preloadImages = preloadedImages($, resolveBase);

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
      const before = schema.length;
      collectSchema(data, schema, false);
      // tipos escritos com o apelido "type" (ver collectSchema) também contam
      schema.slice(before).forEach((n) => types.add(n.type));
      base.jsonLd.push({ raw, valid: true, types: [...types] });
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
  const lower = text.toLowerCase();
  base.textHash = base.wordCount >= 30 ? fnv(lower, 0x811c9dc5).toString(16) : undefined;
  base.simhash = base.wordCount >= 50 ? simhash(lower) : undefined;
  // shell de app: contêiner de framework quase vazio, ou página praticamente sem texto e cheia de scripts
  base.jsShell =
    (base.wordCount < 60 && $("#root, #app, #__next, #__nuxt, [data-reactroot], app-root").length > 0) ||
    (base.wordCount < 15 && (base.scripts?.length ?? 0) >= 3);
  base.longestUnbrokenText = longestRun($);
  base.faqVisibility = faqVisibility(schema, $);
  base.unansweredQuestions = unansweredQuestions($);
  const years = [...text.matchAll(/\b(20[0-3]\d)\b/g)].map((m) => Number(m[1]));
  base.yearsMentioned = [...new Set(years)].slice(0, 20);
  // por último: este passo remove código e cabeçalho/menu/rodapé do $ (nada depois dele lê o $)
  extractContentSignals($, base, fetch, text);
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
  // og:image:url é o mesmo que og:image no protocolo Open Graph (Vercel usa só ele)
  if (!social["og:image"] && social["og:image:url"]) social["og:image"] = social["og:image:url"];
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

  let largeInlineSvgBytes = 0;
  let largeInlineSvgCount = 0;
  $("svg").each((_, el) => {
    const len = ($.html(el) ?? "").length;
    if (len >= 15_360) {
      largeInlineSvgCount += 1;
      largeInlineSvgBytes += len;
    }
  });
  let base64ImageBytes = 0;
  let base64ImageCount = 0;
  $("img[src^='data:image/' i], source[srcset^='data:image/' i]").each((_, el) => {
    const raw = ($(el).attr("src") ?? $(el).attr("srcset") ?? "").trim();
    if (raw.length >= 10_240) {
      base64ImageCount += 1;
      base64ImageBytes += raw.length;
    }
  });
  base.largeInlineSvgBytes = largeInlineSvgBytes;
  base.largeInlineSvgCount = largeInlineSvgCount;
  base.base64ImageBytes = base64ImageBytes;
  base.base64ImageCount = base64ImageCount;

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
    const abs = resolveHref(href, resolveBase);
    // link escondido de leitores de tela (clone de carrossel, menu fechado com inert) não precisa de nome
    if (abs && !hiddenFromA11y($, el) && !hasAccessibleName($, el)) emptyLinks.push(abs);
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
  // <a><button> aninhados: o leitor de tela anuncia o link, então o caso conta uma vez só (em links)
  base.buttonsWithoutText = $("button, [role=button]").filter(
    (_, el) => $(el).parents("a[href]").length === 0 && !hiddenFromA11y($, el) && !hasAccessibleName($, el),
  ).length;
  const labelled = new Set($("label[for]").map((_, el) => $(el).attr("for")).get());
  base.inputsWithoutLabel = $("input, select, textarea").filter((_, el) => {
    const $el = $(el);
    const type = ($el.attr("type") ?? "text").toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) return false;
    if (hiddenFromA11y($, el)) return false;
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
    // ids dentro de <template> (inclusive shadow DOM declarativo) ficam em outro escopo
    if (inTemplate(el)) return;
    const id = $(el).attr("id")!.trim();
    if (!id) return; // id="" não é um id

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
  // o conteúdo do <noscript> chega como texto cru: tira as tags (pixel do Google Tag Manager,
  // iframe de rastreio) para contar só o texto que um visitante sem JavaScript leria
  base.hasNoscript = $("noscript").text().replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().length > 40;
}

// =====================================================================================================
// Etapa 1 (imagens, acessibilidade, links de confiança): o que o navegador e o leitor de tela veem de
// verdade, e não só o que está escrito no HTML.
// =====================================================================================================

/** Tela de referência para escolher a imagem do srcset: computador comum, 1366 px de largura, densidade 1. */
export const DESKTOP_WIDTH = 1366;

/** Tipos de imagem que o Chrome entende num <source type="...">. */
const SUPPORTED_IMAGE_TYPE = /^image\/(avif|webp|jpeg|jpg|png|gif|apng|svg\+xml|x-icon|bmp)$/i;

/** Divide por vírgulas que não estão dentro de parênteses (sizes e media queries). */
function splitTopLevel(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

/** Converte um comprimento CSS simples para px na tela dada (px, vw, em/rem; calc/min/max aproximados). */
function cssLengthPx(len: string, vw: number): number | null {
  const l = len.trim().toLowerCase();
  // calc(100vw - 32px), min(100vw, 800px)...: usa a parte em vw, senão o primeiro px (aproximação)
  const n = (re: RegExp) => {
    const m = l.match(re);
    return m ? Number(m[1]) : null;
  };
  const v = n(/([\d.]+)vw/);
  if (v !== null) return (v * vw) / 100;
  const px = n(/([\d.]+)px/);
  if (px !== null) return px;
  const em = n(/([\d.]+)r?em/);
  return em !== null ? em * 16 : null;
}

/**
 * Diz se uma media query vale numa tela de computador com a largura dada. Entende (min-width),
 * (max-width), "and", "not" simples, listas com vírgula, orientação e tema; o resto conta como "não vale".
 */
export function mediaMatches(media: string, vw = DESKTOP_WIDTH): boolean {
  const q = media.trim().toLowerCase();
  if (!q || q === "all" || q === "screen") return true;
  return splitTopLevel(q).some((part) => {
    const negate = /^not\s/.test(part);
    const body = part.replace(/^(not|only)\s+/, "");
    if (/^print\b/.test(body)) return negate;
    const feats = [...body.matchAll(/\(([^()]*)\)/g)].map((m) => m[1].trim());
    if (!feats.length) return !negate && /^(screen|all)\b/.test(body);
    const ok = feats.every((f) => {
      const m = f.match(/^(min|max)-width\s*:\s*([\d.]+)\s*(px|em|rem)?$/);
      if (m) {
        const px = Number(m[2]) * (m[3] === "em" || m[3] === "rem" ? 16 : 1);
        return m[1] === "min" ? vw >= px : vw <= px;
      }
      if (/^orientation\s*:\s*landscape$/.test(f)) return true;
      if (/^orientation\s*:\s*portrait$/.test(f)) return false;
      if (/^prefers-color-scheme\s*:\s*light$/.test(f)) return true;
      if (/^prefers-reduced-motion\s*:\s*no-preference$/.test(f)) return true;
      if (/^(hover\s*:\s*hover|pointer\s*:\s*fine)$/.test(f)) return true;
      return false;
    });
    return negate ? !ok : ok;
  });
}

/** Largura (px) do espaço da imagem segundo o atributo sizes; sem sizes, a tela toda (regra do HTML). */
export function sizesSlotPx(sizes: string | undefined, vw = DESKTOP_WIDTH, widthAttr: number | null = null): number {
  const s = (sizes ?? "").trim();
  if (!s) return vw;
  for (const entry of splitTopLevel(s)) {
    if (/^auto\b/i.test(entry)) return widthAttr ?? vw;
    // "(condição) comprimento": o comprimento é o fim da entrada
    const m = entry.match(/^(.*?)\s*((?:calc|min|max|clamp)\(.*\)|[\d.]+(?:px|vw|r?em))$/i);
    if (!m) continue;
    if (m[1] && !mediaMatches(m[1], vw)) continue;
    const px = cssLengthPx(m[2], vw);
    if (px !== null) return px;
  }
  return vw;
}

/** Lê um srcset seguindo a regra do HTML (URLs podem ter vírgula, como em w_300,h_200). */
export function parseSrcset(srcset: string): { url: string; w?: number; x?: number }[] {
  const out: { url: string; w?: number; x?: number }[] = [];
  let i = 0;
  const s = srcset;
  while (i < s.length) {
    while (i < s.length && /[\s,]/.test(s[i])) i++;
    if (i >= s.length) break;
    let start = i;
    while (i < s.length && !/\s/.test(s[i])) i++;
    let url = s.slice(start, i);
    let desc = "";
    if (url.endsWith(",")) url = url.replace(/,+$/, "");
    else {
      start = i;
      while (i < s.length && s[i] !== ",") i++;
      desc = s.slice(start, i).trim();
      i++;
    }
    if (!url) continue;
    const w = desc.match(/^(\d+)w$/i);
    const x = desc.match(/^([\d.]+)x$/i);
    out.push(w ? { url, w: Number(w[1]) } : { url, x: x ? Number(x[1]) : 1 });
  }
  return out;
}

/**
 * O candidato do srcset que o navegador escolhe: com largura (w), o menor que cobre o espaço do sizes;
 * com densidade (x), o menor que cobre a densidade da tela. Sem candidatos, null.
 */
export function pickSrcsetCandidate(srcset: string, sizes?: string, widthAttr: number | null = null, vw = DESKTOP_WIDTH, dpr = 1): string | null {
  const cands = parseSrcset(srcset);
  if (!cands.length) return null;
  const byWidth = cands.filter((c) => c.w).sort((a, b) => a.w! - b.w!);
  if (byWidth.length) {
    const need = sizesSlotPx(sizes, vw, widthAttr) * dpr;
    return (byWidth.find((c) => c.w! >= need) ?? byWidth[byWidth.length - 1]).url;
  }
  const byDensity = cands.sort((a, b) => (a.x ?? 1) - (b.x ?? 1));
  return (byDensity.find((c) => (c.x ?? 1) >= dpr) ?? byDensity[byDensity.length - 1]).url;
}

const numAttr = (v: string | undefined) => {
  const n = Number((v ?? "").trim().replace(/px$/i, ""));
  return v && Number.isFinite(n) && n > 0 ? n : null;
};

/** O arquivo que um navegador de computador baixa para esta <img> (sem resolver o endereço). */
function effectiveImageSrc($: cheerio.CheerioAPI, el: Element): string | null {
  const $el = $(el);
  const widthAttr = numAttr($el.attr("width"));
  const sizes = $el.attr("sizes") ?? $el.attr("data-sizes");
  const $pic = $el.parent();
  if ($pic.is("picture")) {
    // o navegador usa o primeiro <source> com tipo que ele entende e media que vale para a tela
    for (const source of $pic.children("source").toArray()) {
      const $s = $(source);
      const type = ($s.attr("type") ?? "").trim();
      if (type && !SUPPORTED_IMAGE_TYPE.test(type)) continue;
      const media = $s.attr("media");
      if (media && !mediaMatches(media)) continue;
      const srcset = $s.attr("srcset") ?? $s.attr("data-srcset");
      if (!srcset) continue;
      const pick = pickSrcsetCandidate(srcset, $s.attr("sizes") ?? sizes, widthAttr);
      if (pick) return pick;
    }
  }
  const src = $el.attr("src")?.trim() ?? "";
  // placeholder de lazy-load (src em data: ou vazio): vale o que o script vai colocar
  const placeholder = !src || src.startsWith("data:");
  const srcset = $el.attr("srcset") ?? (placeholder ? $el.attr("data-srcset") : undefined);
  if (srcset) {
    const pick = pickSrcsetCandidate(srcset, sizes, widthAttr);
    if (pick) return pick;
  }
  if (placeholder) return $el.attr("data-src") || $el.attr("data-lazy-src") || $el.attr("data-original") || src || null;
  return src;
}

/** src="" escrito no HTML, sem nada que o preencha (srcset ou data-src de lazy-load) e visível. */
function isEmptySrc($: cheerio.CheerioAPI, el: Element): boolean {
  const $el = $(el);
  const src = $el.attr("src");
  if (src === undefined || src.trim() !== "") return false;
  if ($el.attr("srcset") || $el.attr("data-src") || $el.attr("data-srcset") || $el.attr("data-lazy-src") || $el.attr("data-original")) return false;
  return !hiddenFromA11y($, el);
}

/** Imagem que leitores de tela ignoram de propósito: aria-hidden, role=presentation/none ou pixel 1x1. */
function isDecorativeImage($: cheerio.CheerioAPI, el: Element): boolean {
  const $el = $(el);
  if (/^(presentation|none)$/i.test(($el.attr("role") ?? "").trim())) return true;
  if (hiddenFromA11y($, el)) return true;
  const w = numAttr($el.attr("width"));
  const h = numAttr($el.attr("height"));
  if (w !== null && h !== null && w <= 1 && h <= 1) return true;
  const style = ($el.attr("style") ?? "").toLowerCase();
  return /(^|;)\s*width\s*:\s*[01]px/.test(style) && /(^|;)\s*height\s*:\s*[01]px/.test(style);
}

/**
 * A imagem já tem o espaço reservado antes de carregar: width+height, ou style com altura/aspect-ratio,
 * ou o padrão "fill" do next/image (position:absolute com 100% de altura e largura no contêiner),
 * ou o <source> do <picture> com width e height.
 */
function reservesSpace($: cheerio.CheerioAPI, el: Element): boolean {
  const $el = $(el);
  if ($el.attr("width") && $el.attr("height")) return true;
  const style = ($el.attr("style") ?? "").toLowerCase().replace(/\s+/g, "");
  if (/aspect-ratio:/.test(style)) return true;
  if (/(^|;)height:(?!auto)[^;]+/.test(style) && /(^|;)width:[^;]+/.test(style)) return true;
  if (/position:absolute/.test(style) && /(^|;)height:100%/.test(style) && /(^|;)width:100%/.test(style)) return true;
  const $pic = $el.parent();
  return $pic.is("picture") && $pic.children("source[width][height]").length > 0;
}

/** Palavras de texto entre o fim do H1 e a imagem a partir das quais ela já não é o banner. */
const HERO_MAX_WORDS_AFTER_H1 = 40;

/**
 * Imagens na "zona do banner": antes do primeiro H2 que vem depois do H1 e com no máximo ~40 palavras
 * de texto entre o H1 e a imagem (com um parágrafo no meio, ela tende a ficar abaixo da primeira tela).
 * Sem H1, o primeiro H2 faz o papel de título e a zona vai até o segundo H2. Ex.: a foto de colaborador
 * no fim da home do MDN e os cards de post depois do texto de abertura da Rocketseat ficam de fora.
 */
function heroZoneImages($: cheerio.CheerioAPI): Set<Element> {
  const zone = new Set<Element>();
  const hasH1 = $("h1").length > 0;
  let seenH1 = false;
  let h2After = 0;
  let words = 0;
  let done = false;
  const walk = (n: AnyNode) => {
    if (done) return;
    if (n.type === "text") {
      if (seenH1) words += ((n as unknown as { data: string }).data.match(/\S+/g) ?? []).length;
      return;
    }
    if (n.type === "script" || n.type === "style" || !("children" in n)) return;
    const el = n as Element;
    if (el.name === "template" || el.name === "noscript") return;
    if (el.name === "h2" && (!hasH1 || seenH1) && ++h2After >= (hasH1 ? 1 : 2)) {
      done = true;
      return;
    }
    if (el.name === "img" && words <= HERO_MAX_WORDS_AFTER_H1) zone.add(el);
    el.children.forEach(walk);
    if (el.name === "h1") seenH1 = true;
  };
  $.root()[0].children.forEach(walk);
  return zone;
}

/** Palavras que indicam ícone, avatar, logo ou selo no nome do arquivo, na classe ou no alt. */
const NOT_HERO = /avatar|gravatar|author|autor|profile|perfil|icon|icone|ícone|logo|badge|selo|seal|flag|bandeira|emoji|sprite|\bvisa\b|mastercard|pagamento|payment/i;

/** Pode ser a imagem principal: não é minúscula, nem ícone/avatar/selo, nem está em menu, rodapé, tabela ou depoimento. */
function couldBeHero($: cheerio.CheerioAPI, el: Element): boolean {
  const $el = $(el);
  if (($el.attr("fetchpriority") ?? "").toLowerCase() === "low") return false;
  if ($el.attr("hidden") !== undefined || /display\s*:\s*none/i.test($el.attr("style") ?? "")) return false;
  if ($el.parents("nav, footer, table, blockquote, aside, [role=navigation], [role=contentinfo], [role=complementary]").length) return false;
  // <header> do site (fora do conteúdo); o <header> de um artigo pode ter a foto de capa
  if ($el.parents("header, [role=banner]").filter((_, h) => $(h).parents("main, article").length === 0).length) return false;
  const w = numAttr($el.attr("width"));
  const h = numAttr($el.attr("height"));
  const slot = $el.attr("sizes") ? sizesSlotPx($el.attr("sizes"), DESKTOP_WIDTH, w) : null;
  // tamanho no nome do arquivo (WordPress: foto-96x96.png)
  const file = ($el.attr("src") ?? "").split(/[?#]/)[0].split("/").pop() ?? "";
  const fileSize = file.match(/-(\d{2,4})x(\d{2,4})\.\w+$/);
  const small = (n: number | null) => n !== null && n <= 128;
  if (small(w) || small(h) || small(slot) || (fileSize && (small(Number(fileSize[1])) || small(Number(fileSize[2]))))) return false;
  // endereço inteiro (secure.gravatar.com, /authors/...), classe e alt
  if (NOT_HERO.test($el.attr("src") ?? "") || NOT_HERO.test($el.attr("class") ?? "") || NOT_HERO.test($el.attr("alt") ?? "")) return false;
  return !/^data:|\.svg(\?|$)/i.test(($el.attr("src") ?? "").trim());
}

/** Imagens pré-carregadas com <link rel="preload" as="image"> (o arquivo de computador), sem SVG. */
function preloadedImages($: cheerio.CheerioAPI, resolveBase: string): string[] {
  const out = new Set<string>();
  $('link[rel~="preload" i][as="image" i]').each((_, el) => {
    const $el = $(el);
    const media = $el.attr("media");
    if (media && !mediaMatches(media)) return;
    const set = $el.attr("imagesrcset");
    const href = (set && pickSrcsetCandidate(set, $el.attr("imagesizes"))) || $el.attr("href");
    const abs = href ? resolveHref(href, resolveBase) : null;
    if (abs && !/\.svg(\?|$)/i.test(abs)) out.add(abs);
  });
  return [...out];
}

/** O elemento está dentro de um <template> (conteúdo inerte ou shadow DOM declarativo). */
export function inTemplate(el: AnyNode): boolean {
  for (let n = el.parent; n; n = n.parent) if ((n as Element).name === "template") return true;
  return false;
}

/** Fora da árvore de acessibilidade: aria-hidden="true", hidden, inert, display:none/visibility:hidden ou <template>. */
function hiddenFromA11y($: cheerio.CheerioAPI, el: Element): boolean {
  if (inTemplate(el)) return true;
  const $el = $(el);
  if ($el.closest('[aria-hidden="true"], [aria-hidden="TRUE"], [hidden], [inert]').length) return true;
  return $el
    .parents('[style*="none" i], [style*="hidden" i]')
    .addBack('[style*="none" i], [style*="hidden" i]')
    .toArray()
    .some((n) => /display\s*:\s*none|visibility\s*:\s*hidden/i.test($(n).attr("style") ?? ""));
}

/**
 * Tem nome para o leitor de tela: texto (inclusive texto escondido só visualmente, tipo .sr-only),
 * aria-label, aria-labelledby, title, alt de imagem interna, <title> ou aria-label de SVG.
 */
function hasAccessibleName($: cheerio.CheerioAPI, el: Element): boolean {
  const $el = $(el);
  if ($el.attr("aria-label")?.trim() || $el.attr("aria-labelledby")?.trim() || $el.attr("title")?.trim()) return true;
  const hiddenInside = $el.find('[aria-hidden="true"], [hidden], template');
  // caminho rápido (a maioria dos links): tem texto e nada escondido dentro
  if (!hiddenInside.length && /\S/.test($el.text())) return true;
  // o texto de partes aria-hidden não entra no nome
  const visible = $el.clone();
  visible.find('[aria-hidden="true"], [hidden], script, style, template').remove();
  if (visible.text().replace(/\s+/g, "")) return true;
  if (visible.find("img[alt], input[type=image][alt]").filter((_, i) => !!$(i).attr("alt")?.trim()).length) return true;
  if (visible.find("[aria-label], [aria-labelledby], [title]").filter((_, n) => !!($(n).attr("aria-label") ?? $(n).attr("aria-labelledby") ?? $(n).attr("title"))?.trim()).length) return true;
  return visible.find("svg title").filter((_, t) => !!$(t).text().trim()).length > 0;
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Texto e caminho do link, sem acento e em minúsculas, para procurar palavras. */
function linkHaystack(l: { url: string; text: string }): string {
  let path = "";
  try {
    const u = new URL(l.url);
    path = `${u.hostname} ${decodeURIComponent(u.pathname)}`;
  } catch {
    path = l.url;
  }
  return fold(`${path} ${l.text}`);
}

// "politica" sozinha não basta: portais de notícia têm a seção /politica/ (g1)
const PRIVACY_LINK = /privac|privacy|lgpd|protecao[-_ ]de[-_ ]dados|politica[-_ ]de[-_ ](dados|cookies)|data[-_ ]protection/;
const ABOUT_LINK = /sobre|quem[-_ ]somos|\ba[-_ ]marca\b|nossa[-_ ]historia|institucional|empresa|about|our[-_ ]story|conheca[-_ ]a/;

/**
 * O link leva a uma política de privacidade (de qualquer domínio: muitas marcas usam a política do
 * grupo, como privacidade.globo.com ou semrush.com). Olha o endereço e o texto, sem acento.
 */
export const isPrivacyLink = (l: { url: string; text: string }) => PRIVACY_LINK.test(linkHaystack(l));

/** O link leva a uma página "Sobre" / "Quem somos" / "A marca" / "Institucional" (qualquer domínio). */
export const isAboutLink = (l: { url: string; text: string }) => ABOUT_LINK.test(linkHaystack(l));

/**
 * Achata um JSON-LD em nós com @type (inclui @graph e objetos aninhados).
 * `parentKey` guarda em que propriedade o nó estava (ausente = nó de topo ou item de @graph).
 */
function collectSchema(n: unknown, out: SchemaNode[], ctx: boolean, parentKey?: string) {
  if (Array.isArray(n)) return n.forEach((x) => collectSchema(x, out, ctx, parentKey));
  if (!n || typeof n !== "object") return;
  const o = n as Record<string, unknown>;
  const c = o["@context"];
  const hasCtx = ctx || (typeof c === "string" && /schema\.org/i.test(c)) || (typeof c === "object" && c !== null);
  // O contexto oficial do schema.org define "type" como apelido de "@type" (e o validador do
  // schema.org aceita): com esse contexto, {"type": "WebPage"} vale o mesmo que {"@type": "WebPage"}.
  const t = o["@type"] ?? (hasCtx ? o.type : undefined);
  const types = typeof t === "string" ? [t] : Array.isArray(t) ? t.filter((x): x is string => typeof x === "string") : [];
  for (const type of types)
    out.push({ type: type.replace(/^https?:\/\/schema\.org\//, ""), props: o, hasContext: hasCtx, source: "json-ld", ...(parentKey && { parentKey }) });
  for (const [k, v] of Object.entries(o)) if (k !== "@context") collectSchema(v, out, hasCtx, k === "@graph" ? parentKey : k);
}

/** Maior sequência de palavras em parágrafos sem um subtítulo no meio. */
/** Texto para comparar perguntas: minúsculas, sem acento nem pontuação, espaços únicos. */
const normalizeText = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Perguntas do FAQPage/QAPage (JSON-LD) que não aparecem no texto da página (sem scripts). */
function faqVisibility(schema: SchemaNode[], $: cheerio.CheerioAPI): PageData["faqVisibility"] {
  if (!schema.some((n) => /^(FAQPage|QAPage)$/.test(n.type))) return undefined;
  const names = schema
    .filter((n) => n.type === "Question" && typeof n.props.name === "string")
    // plugins às vezes põem HTML e entidades no name ("<strong>Prazo</strong> &amp; entrega?")
    .map((n) => (n.props.name as string).replace(/<[^>]*>|&[a-z0-9#]+;/gi, " ").replace(/\s+/g, " ").trim())
    .filter((q) => normalizeText(q));
  if (!names.length) return undefined;
  // texto com espaço entre elementos ($("body").text() cola "<h1>Dúvidas</h1><p>Quanto" em "DúvidasQuanto")
  const parts: string[] = [];
  const walk = (nodes: AnyNode[]) => {
    for (const n of nodes) {
      if (n.type === "text") parts.push(n.data);
      else if ("children" in n) walk(n.children as AnyNode[]);
    }
  };
  walk($("body").toArray());
  const body = ` ${normalizeText(parts.join(" "))} `;
  return { total: names.length, missing: names.filter((q) => !body.includes(` ${normalizeText(q)} `)).slice(0, 20) };
}

/**
 * H2/H3 que fazem uma pergunta (terminam em "?", 3+ palavras) sem resposta logo abaixo: menos de
 * ANSWER_MIN_WORDS palavras até o próximo subtítulo. Fora de menu, cabeçalho, rodapé e barra lateral.
 */
function unansweredQuestions($: cheerio.CheerioAPI): string[] {
  const HEADING = "h1, h2, h3, h4, h5, h6";
  const out: string[] = [];
  $("h2, h3").each((_, el) => {
    const $h = $(el);
    const q = $h.text().replace(/\s+/g, " ").trim();
    if (!/\?$/.test(q) || q.split(" ").length < 3) return;
    if ($h.parents("nav, header, footer, aside, [role=navigation], [role=banner], [role=contentinfo]").length) return;
    // acordeão: o título fica dentro de um botão/div e a resposta é irmã do embrulho
    let cur = $h;
    while (!cur.next().length && cur.parent().length && !cur.parent().is("body, main, article, section")) cur = cur.parent();
    let words = 0;
    for (let n = cur.next(); n.length && words < ANSWER_MIN_WORDS; n = n.next()) {
      if (n.is(HEADING)) break;
      const inner = n.find(HEADING);
      const c = n.clone();
      c.find(HEADING).remove();
      words += c.text().split(/\s+/).filter(Boolean).length;
      if (inner.length) break; // a seção seguinte começa aqui dentro
    }
    if (words < ANSWER_MIN_WORDS) out.push(q.slice(0, 120));
  });
  return out.slice(0, 10);
}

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

// =====================================================================================
// Frente conteúdo/schema/IA (etapa 1): sinais para os checks de artigo, schema, conteúdo
// quase duplicado, lorem ipsum e dependência de JavaScript. Tudo aqui é aditivo.
// =====================================================================================

const MONTHS = "jan|fev|feb|mar|abr|apr|mai|may|jun|jul|ago|aug|set|sep|out|oct|nov|dez|dec";
/** "Publicado em 10/05/2024", "Atualizado em 3 de dezembro", "Published: Aug 10, 2026", "Last updated 2023-07-27". */
const DATE_IN_TEXT = new RegExp(
  `(publicad[oa]|atualizad[oa]|postad[oa]|published|updated|posted)( em| on| in|:)?\\s*` +
    `(\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}\\s+de\\s+[a-zç]{3,9}|(${MONTHS})[a-z]*\\.?\\s+\\d{1,2},?\\s+\\d{4}|\\d{1,2}\\s+(${MONTHS})[a-z]*\\.?\\s+\\d{4})`,
  "i",
);
/** Caminhos de página de autor: /autor/fulano, /autores/fulano, /authors/name, /equipe/fulano. */
const AUTHOR_PATH = /\/(autor|autores|author|authors|equipe|colunistas?|perfil|profile|team|people)\/[^/?#]+/i;

/**
 * Sinais extras da página. Roda no fim do parsePage porque remove do $ os blocos de código e o
 * "chrome" (cabeçalho, menu, rodapé) para medir só o conteúdo principal.
 */
function extractContentSignals($: cheerio.CheerioAPI, base: PageData, fetch: FetchResult, bodyText: string) {
  const html = fetch.body;
  base.wpTemplate = wordpressTemplate($("body").attr("class") ?? "");
  base.articleElements = $("article").length;
  base.jsFramework = jsFramework($, html);

  // microdata (itemscope/itemtype): o Google lê igual ao JSON-LD
  const micro = collectMicrodata($);
  if (micro.length) base.schema = [...(base.schema ?? []), ...micro].slice(0, 100);
  base.jsonLdUntyped = untypedJsonLd(base.jsonLd);

  base.authorSignal = hasAuthorSignal($, base);
  base.dateSignal =
    $("time[datetime], [itemprop~='datePublished'], [itemprop~='dateModified']").length > 0 || DATE_IN_TEXT.test(bodyText.slice(0, 100_000));

  // Esqueleto de app: pouco texto no HTML (menos de 200 palavras), um framework de JavaScript,
  // muitos scripts e muitos contêineres vazios que o JavaScript preenche depois (vitrines, listas).
  // Um site com renderização no servidor (SSR) entrega o texto pronto e não cai aqui.
  const bodyEls = $("body *").length;
  base.emptyContainers = $("body div, body section, body ul, body li, body article").filter(
    (_, el) => $(el).children().length === 0 && !$(el).text().trim(),
  ).length;
  const skeleton =
    base.wordCount < 200 &&
    !!base.jsFramework &&
    (base.scripts?.length ?? 0) >= 8 &&
    base.emptyContainers >= 40 &&
    base.emptyContainers >= bodyEls * 0.15;
  base.jsShell = !!base.jsShell || skeleton;

  // lorem ipsum só conta no texto visível, fora de exemplos de código (tutoriais citam o texto)
  $("pre, code, kbd, samp, textarea").remove();
  base.loremIpsum = /lorem ipsum|dolor sit amet/i.test($("body").text());

  // conteúdo principal: sem cabeçalho, menu, rodapé, barra lateral e blocos que são só links
  const main = mainContentText($);
  base.mainWordCount = main ? main.split(" ").length : 0;
  base.mainSimhash = base.mainWordCount >= 150 ? simhash(main.toLowerCase()) : undefined;
}

/** Tipo de página pelas classes que o WordPress põe no <body> (só quando o site é WordPress). */
function wordpressTemplate(cls: string): PageData["wpTemplate"] {
  if (!/\b(postid-\d+|page-id-\d+|wp-theme-[\w-]+|wp-singular|wp-custom-logo)\b/.test(cls)) return null;
  if (/\bsingle-post\b/.test(cls)) return "post";
  if (/\b(archive|category|tag|author|search|blog|date|paged)\b/.test(cls)) return "listing";
  if (/\b(page|page-id-\d+)\b/.test(cls)) return "page";
  return null;
}

/** Framework que monta a página no navegador, pelo rastro que ele deixa no HTML. */
function jsFramework($: cheerio.CheerioAPI, html: string): string | null {
  if (/self\.__next_f|id=["']?__NEXT_DATA__/.test(html)) return "Next.js";
  if (/window\.__NUXT__|id=["']?__NUXT_DATA__/.test(html)) return "Nuxt";
  if (/\bng-version=/.test(html)) return "Angular";
  if (/id=["']?___gatsby/.test(html)) return "Gatsby";
  if (/__sveltekit/.test(html)) return "SvelteKit";
  if (/window\.__remixContext/.test(html)) return "Remix";
  if ($("#root, #app, [data-reactroot], [data-v-app], app-root").length) return "React/Vue";
  return null;
}

/** Itens de microdata do schema.org, no mesmo formato dos nós de JSON-LD. */
function collectMicrodata($: cheerio.CheerioAPI): SchemaNode[] {
  const out: SchemaNode[] = [];
  $("[itemscope][itemtype]")
    .slice(0, 60)
    .each((_, el) => {
      const $el = $(el);
      const types = schemaTypes($el.attr("itemtype"));
      if (!types.length) return;
      const props = microdataProps($, el, 0);
      const prop = $el.attr("itemprop")?.trim().split(/\s+/)[0];
      const parentKey = prop && $el.parent().closest("[itemscope]").length ? prop : undefined;
      for (const type of types) out.push({ type, props, hasContext: true, source: "microdata", ...(parentKey && { parentKey }) });
    });
  return out;
}

const schemaTypes = (itemtype: string | undefined) =>
  (itemtype ?? "")
    .split(/\s+/)
    .filter((t) => /^https?:\/\/schema\.org\/\w/i.test(t))
    .map((t) => t.replace(/^https?:\/\/schema\.org\//i, "").replace(/\/$/, ""));

/** Propriedades de um item de microdata: só as que pertencem a ele (não a um item aninhado). */
function microdataProps($: cheerio.CheerioAPI, scope: Element, depth: number): Record<string, unknown> {
  const props: Record<string, unknown> = {};
  $(scope)
    .find("[itemprop]")
    .each((_, child) => {
      const $c = $(child);
      if ($c.parent().closest("[itemscope]")[0] !== scope) return;
      const value = $c.is("[itemscope]")
        ? { "@type": schemaTypes($c.attr("itemtype"))[0] ?? "", ...(depth < 3 ? microdataProps($, child, depth + 1) : {}) }
        : microdataValue($c, child.tagName.toLowerCase());
      for (const name of ($c.attr("itemprop") ?? "").split(/\s+/).filter(Boolean)) {
        const prev = props[name];
        props[name] = prev === undefined ? value : Array.isArray(prev) ? [...prev, value] : [prev, value];
      }
    });
  return props;
}

/** Valor de uma propriedade de microdata, pelas regras do HTML (meta → content, a → href, time → datetime...). */
function microdataValue($c: cheerio.Cheerio<Element>, tag: string): string {
  const attr = (a: string) => ($c.attr(a) ?? "").trim();
  if (tag === "meta") return attr("content");
  if (["audio", "embed", "iframe", "img", "source", "track", "video"].includes(tag)) return attr("src");
  if (["a", "area", "link"].includes(tag)) return attr("href");
  if (tag === "object") return attr("data");
  if (tag === "data" || tag === "meter") return attr("value");
  if (tag === "time") return attr("datetime") || $c.text().trim();
  return attr("content") || $c.text().replace(/\s+/g, " ").trim().slice(0, 500);
}

/**
 * Nós de JSON-LD com "type" e sem "@type" fora do contexto do schema.org: aí ninguém reconhece o
 * tipo. (Com "@context": "https://schema.org", "type" é apelido válido de "@type".)
 */
function untypedJsonLd(blocks: PageData["jsonLd"]): string[] {
  const out: string[] = [];
  const schemaCtx = (c: unknown) => (typeof c === "string" && /schema\.org/i.test(c)) || (typeof c === "object" && c !== null);
  const visit = (n: unknown, ctx: boolean) => {
    if (Array.isArray(n)) return n.forEach((x) => visit(x, ctx));
    if (!n || typeof n !== "object") return;
    const o = n as Record<string, unknown>;
    const hasCtx = ctx || schemaCtx(o["@context"]);
    if (o["@type"] === undefined && typeof o.type === "string" && !hasCtx) out.push(o.type);
    if (Array.isArray(o["@graph"])) visit(o["@graph"], hasCtx);
  };
  for (const b of blocks) {
    if (!b.valid || !/"type"\s*:/.test(b.raw)) continue;
    try {
      visit(JSON.parse(b.raw), false);
    } catch {
      // bloco já marcado como válido; não deve acontecer
    }
  }
  return [...new Set(out)].slice(0, 10);
}

/** Autor indicado no HTML: rel=author, itemprop=author, link para página de autor, bloco de autor ou "Por Fulano". */
function hasAuthorSignal($: cheerio.CheerioAPI, base: PageData): boolean {
  if ($('[rel~="author" i], [itemprop~="author"], [itemprop~="creator"]').length) return true;
  if (base.links.some((l) => l.internal && AUTHOR_PATH.test(new URL(l.url).pathname))) return true;
  const block = $('[class*="author" i], [class*="byline" i], [id*="author" i]').filter((_, el) => {
    const t = $(el).text().replace(/\s+/g, " ").trim();
    return t.length >= 3 && t.length <= 200;
  });
  if (block.length) return true;
  // só elementos de texto curto (div e li podem embrulhar a página inteira e custam caro)
  return (
    $("p, span, address, small")
      .slice(0, 1500)
      .filter((_, el) => {
        if ($(el).children().length > 3) return false;
        const t = $(el).text().replace(/\s+/g, " ").trim();
        return t.length <= 120 && /^([Pp]or|[Bb]y|[Ee]scrito por|[Tt]exto de|[Ww]ritten by)\s+\p{Lu}\p{L}+/u.test(t);
      }).length > 0
  );
}

/** Texto do conteúdo principal: <main> (se houver um só) ou o corpo, sem cabeçalho, menu, rodapé e barras. */
function mainContentText($: cheerio.CheerioAPI): string {
  const mains = $("main, [role=main]");
  const scope = mains.length === 1 ? mains.first() : $("body");
  scope
    .find(
      "header, nav, footer, aside, dialog, [role=navigation], [role=banner], [role=contentinfo], [role=complementary], [role=search], [role=dialog], [aria-hidden=true], [hidden]",
    )
    .remove();
  // menus sem tag semântica (megamenu em <div class="menu">): só sai se for quase só links
  scope
    .find('[class*="menu" i], [id*="menu" i], [class*="navbar" i], [class*="sidebar" i], [class*="breadcrumb" i], [class*="cookie" i]')
    .slice(0, 150)
    .each((_, el) => {
      const $el = $(el);
      const total = $el.text().replace(/\s+/g, "").length;
      if (!total || total > 50_000) return;
      const inLinks = $el.find("a").text().replace(/\s+/g, "").length;
      if (inLinks / total >= 0.5) $el.remove();
    });
  return scope.text().replace(/\s+/g, " ").trim();
}
