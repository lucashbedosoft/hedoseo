import * as cheerio from "cheerio";
import { fetchUrl, type FetchOpts } from "./fetch";
import type { SitemapInfo } from "./types";

const MAX_SITEMAPS = 5;
const MAX_URLS = 5000;

/** Busca sitemaps (do robots.txt ou /sitemap.xml), seguindo sitemap index até um limite. */
export async function loadSitemaps(candidates: string[], opts: FetchOpts, maxSitemaps = MAX_SITEMAPS): Promise<SitemapInfo> {
  const info: SitemapInfo = { sources: [], urls: [], lastmod: {}, repeated: [] };
  const all = new Set<string>();
  const queue = [...new Set(candidates)];
  const seen = new Set<string>();

  while (queue.length && info.sources.length < maxSitemaps && info.urls.length < MAX_URLS) {
    const url = queue.shift()!;
    if (seen.has(url)) continue;
    seen.add(url);
    const res = await fetchUrl(url, opts);
    if (res.status < 200 || res.status >= 300) {
      info.sources.push({ url, status: res.status, urlCount: 0, error: res.error });
      continue;
    }
    const $ = cheerio.load(res.body, { xml: true });
    const childSitemaps = $("sitemapindex > sitemap > loc").map((_, el) => $(el).text().trim()).get();
    const locs = $("urlset > url > loc").map((_, el) => $(el).text().trim()).get();
    $("urlset > url").each((_, el) => {
      const loc = $(el).find("loc").first().text().trim();
      const lm = $(el).find("lastmod").first().text().trim();
      if (loc && lm && Object.keys(info.lastmod!).length < MAX_URLS) info.lastmod![loc] = lm;
    });
    for (const l of locs) {
      if (all.has(l)) info.repeated!.push(l);
      all.add(l);
    }
    if (!childSitemaps.length && !locs.length) {
      info.sources.push({ url, status: res.status, urlCount: 0, error: "XML sem <urlset> ou <sitemapindex> válido", bytes: res.bytes });
      continue;
    }
    queue.push(...childSitemaps);
    info.urls.push(...locs.slice(0, MAX_URLS - info.urls.length));
    info.sources.push({ url, status: res.status, urlCount: locs.length, bytes: res.bytes });
  }
  info.truncated = queue.some((u) => !seen.has(u)) || info.urls.length >= MAX_URLS;
  return info;
}
