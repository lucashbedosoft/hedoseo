import * as cheerio from "cheerio";
import type { Element } from "domhandler";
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
  // o conteúdo do <noscript> chega como texto cru: tira as tags (pixel do Google Tag Manager,
  // iframe de rastreio) para contar só o texto que um visitante sem JavaScript leria
  base.hasNoscript = $("noscript").text().replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().length > 40;
}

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
