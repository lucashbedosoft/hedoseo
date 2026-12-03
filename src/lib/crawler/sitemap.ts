import * as cheerio from "cheerio";
import { fetchUrl, type FetchOpts } from "./fetch";
import type { SitemapInfo, SitemapOrigin } from "./types";
import { normalizeUrl } from "./url";

const MAX_SITEMAPS = 5;
const MAX_URLS = 5000;
/** Endereços padrão tentados no máximo (não contam no limite de sitemaps lidos). */
const MAX_GUESSES = 10;

/** Endereços padrão de sitemap, na ordem em que os geradores mais comuns usam. */
const STANDARD_NAMES = ["sitemap.xml", "sitemap_index.xml", "wp-sitemap.xml", "sitemap-index.xml"];

/**
 * Onde procurar o sitemap: primeiro o que o robots.txt declara (aceita http:// e caminhos fora da
 * raiz, como /blog/sitemap.xml); depois os nomes padrão na raiz e, se a auditoria começou num
 * caminho (/blog/), também dentro dele (/blog/sitemap_index.xml, /blog/sitemap.xml).
 */
export function sitemapCandidates(origin: string, startUrl: string, declared: string[]): { declared: string[]; guesses: string[] } {
  const guesses = STANDARD_NAMES.map((n) => `${origin}/${n}`);
  try {
    const start = new URL(startUrl);
    if (start.origin === origin) {
      // /blog/br/ -> tenta /blog/br/ e /blog/ (até dois níveis acima da raiz)
      const segs = start.pathname.split("/").filter(Boolean).filter((s) => !/\.\w+$/.test(s));
      for (let n = Math.min(segs.length, 2); n >= 1; n--) {
        const base = `${origin}/${segs.slice(0, n).join("/")}`;
        // WordPress instalado numa pasta (/home/, /blog/) gera o sitemap dentro dela
        guesses.push(`${base}/sitemap_index.xml`, `${base}/sitemap.xml`, `${base}/wp-sitemap.xml`);
      }
    }
  } catch {
    // URL inicial inválida: fica só com a raiz
  }
  const norm = (list: string[]) => [...new Set(list.map((u) => normalizeUrl(u)).filter((u): u is string => !!u))];
  return { declared: norm(declared), guesses: norm(guesses) };
}

/**
 * Lê os sitemaps: todos os declarados no robots.txt (e os filhos dos sitemap index) até o limite;
 * se nenhum deles for um sitemap válido, tenta os endereços padrão até achar um.
 * As URLs saem normalizadas (acentos em %XX, "https://site.com" com barra), para comparar com as
 * páginas rastreadas sem falso "fora do sitemap".
 */
export async function loadSitemaps(
  candidates: { declared: string[]; guesses: string[] },
  opts: FetchOpts,
  maxSitemaps = MAX_SITEMAPS,
): Promise<SitemapInfo> {
  const info: SitemapInfo = { sources: [], urls: [], lastmod: {}, repeated: [] };
  const all = new Set<string>();
  const seen = new Set<string>();
  const pending: { url: string; origin: SitemapOrigin; parent?: string }[] = [];
  let read = 0;

  /** Baixa e lê um sitemap; devolve true se era um sitemap válido (urlset ou sitemapindex). */
  const readOne = async (url: string, origin: SitemapOrigin, parent?: string): Promise<boolean> => {
    seen.add(url);
    const res = await fetchUrl(url, opts);
    const meta = { origin, ...(parent && { parent }) };
    if (res.status < 200 || res.status >= 300) {
      info.sources.push({ url, status: res.status, urlCount: 0, error: res.error, ...meta });
      return false;
    }
    const $ = cheerio.load(res.body, { xml: true });
    const childSitemaps = $("sitemapindex > sitemap > loc")
      .map((_, el) => normalizeUrl($(el).text()))
      .get()
      .filter((u): u is string => !!u);
    const locs: string[] = [];
    $("urlset > url").each((_, el) => {
      const raw = $(el).find("loc").first().text().trim();
      if (!raw) return;
      const loc = normalizeUrl(raw) ?? raw;
      locs.push(loc);
      const lm = $(el).find("lastmod").first().text().trim();
      if (lm && Object.keys(info.lastmod!).length < MAX_URLS) info.lastmod![loc] = lm;
    });
    if (!childSitemaps.length && !locs.length) {
      // endereço padrão que devolve uma página comum (404 "bonito" com 200) não é sitemap quebrado
      const html = /text\/html/i.test(res.headers["content-type"] ?? "") || /^\s*(<!doctype html|<html)/i.test(res.body);
      if (origin === "guess" && html) {
        info.sources.push({ url, status: res.status, urlCount: 0, notSitemap: true, ...meta });
        return false;
      }
      info.sources.push({ url, status: res.status, urlCount: 0, error: "XML sem <urlset> ou <sitemapindex> válido", bytes: res.bytes, ...meta });
      return false;
    }
    for (const l of locs) {
      if (all.has(l)) info.repeated!.push(l);
      all.add(l);
    }
    for (const c of childSitemaps) pending.push({ url: c, origin: "child", parent: url });
    info.urls.push(...locs.slice(0, MAX_URLS - info.urls.length));
    info.sources.push({ url, status: res.status, urlCount: locs.length, bytes: res.bytes, ...(childSitemaps.length && { isIndex: true }), ...meta });
    return true;
  };

  /** Lê a fila (declarados e filhos), em ordem, até o limite de sitemaps e de URLs. */
  const drain = async () => {
    while (pending.length && read < maxSitemaps && info.urls.length < MAX_URLS) {
      const next = pending.shift()!;
      if (seen.has(next.url)) continue;
      read++;
      await readOne(next.url, next.origin, next.parent);
    }
  };

  pending.push(...candidates.declared.map((url) => ({ url, origin: "robots" as const })));
  await drain();
  // nada válido no robots.txt: procura nos endereços padrão até achar um
  if (!info.sources.some((s) => s.status >= 200 && s.status < 300 && !s.error && !s.notSitemap)) {
    for (const url of candidates.guesses.slice(0, MAX_GUESSES)) {
      if (seen.has(url)) continue;
      if (await readOne(url, "guess")) {
        await drain();
        break;
      }
    }
  }
  info.truncated = pending.some((p) => !seen.has(p.url)) || info.urls.length >= MAX_URLS;
  return info;
}
