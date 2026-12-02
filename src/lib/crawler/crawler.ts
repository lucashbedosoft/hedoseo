import { startPageError } from "./access-error";
import { fetchUrl, type FetchOpts } from "./fetch";
import { parsePage } from "./parse";
import { isAllowedByRobots, parseRobots } from "./robots";
import { fetchPageSpeed } from "./pagespeed";
import { runProbes } from "./probes";
import { loadSitemaps } from "./sitemap";
import {
  DEFAULT_CRAWL_OPTIONS,
  type CrawlOptions,
  type CrawlResult,
  type PageData,
  type PageSpeedResult,
  type ResourceStatus,
  type SiteProbes,
} from "./types";
import { isSameSite, looksLikeAsset, normalizeInputUrl } from "./url";

/** Executa tarefas com limite de concorrência. */
async function pool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]);
  });
  await Promise.all(workers);
}

/**
 * Crawl BFS do site: robots.txt -> sitemap -> páginas internas (respeitando robots)
 * -> verificação de status dos links que não foram rastreados (externos e excedentes).
 */
export async function crawlSite(input: string, options: Partial<CrawlOptions> = {}): Promise<CrawlResult> {
  const opts: CrawlOptions = { ...DEFAULT_CRAWL_OPTIONS, ...options };
  const started = Date.now();
  const deadline = started + opts.budgetMs;
  const fetchOpts: FetchOpts = {
    timeoutMs: opts.timeoutMs,
    userAgent: opts.userAgent,
    allowPrivateHosts: opts.allowPrivateHosts,
  };

  const startUrl = normalizeInputUrl(input).toString();
  // A primeira busca define a origem real (ex: http -> https, sem www -> com www)
  const first = await fetchUrl(startUrl, fetchOpts);
  // Bloqueio, erro ou arquivo no lugar da página inicial: para com explicação em vez de dar nota a uma página de erro
  const accessError = startPageError(first);
  if (accessError) throw accessError;
  const origin = new URL(first.finalUrl).origin;

  // Em paralelo ao rastreio: velocidade real (PageSpeed) e testes do site inteiro.
  // Os dois respeitam o prazo total; se não terminarem a tempo, ficam de fora.
  const timeLeft = () => Math.max(0, deadline - Date.now());
  const pageSpeedP: Promise<PageSpeedResult | null> =
    opts.pageSpeed && !opts.allowPrivateHosts
      ? fetchPageSpeed(first.finalUrl, { timeoutMs: Math.max(5_000, timeLeft() - 2_000), locale: opts.pageSpeedLocale })
      : Promise.resolve(null);
  const probesP: Promise<SiteProbes | undefined> = opts.probes
    ? runProbes(origin, fetchOpts).catch(() => undefined)
    : Promise.resolve(undefined);

  const robotsUrl = `${origin}/robots.txt`;
  const robotsRes = await fetchUrl(robotsUrl, fetchOpts);
  const robots = parseRobots(robotsUrl, robotsRes.status, robotsRes.body, opts.userAgent);

  const sitemap = await loadSitemaps(
    robots.sitemaps.length ? robots.sitemaps : [`${origin}/sitemap.xml`],
    fetchOpts,
    opts.maxSitemaps,
  );

  const pages: PageData[] = [];
  const inlinks = new Map<string, Set<string>>();
  const visited = new Set<string>();
  const blockedByRobots: string[] = [];
  const addInlink = (to: string, from: string) => {
    if (!inlinks.has(to)) inlinks.set(to, new Set());
    inlinks.get(to)!.add(from);
  };

  const firstPage = parsePage(first, origin, 0);
  pages.push(firstPage);
  visited.add(startUrl);
  visited.add(first.finalUrl);

  let frontier: { url: string; depth: number }[] = [];
  const enqueueLinks = (page: PageData) => {
    for (const link of page.links) {
      addInlink(link.url, page.url);
      if (!link.internal || visited.has(link.url) || looksLikeAsset(link.url)) continue;
      if (page.depth + 1 > opts.maxDepth) continue;
      visited.add(link.url);
      if (!isAllowedByRobots(robots, link.url)) {
        blockedByRobots.push(link.url);
        continue;
      }
      frontier.push({ url: link.url, depth: page.depth + 1 });
    }
  };
  enqueueLinks(firstPage);
  // URLs do sitemap entram no fim da fila (descobre páginas órfãs)
  for (const u of sitemap.urls) {
    if (isSameSite(u, origin) && !visited.has(u) && isAllowedByRobots(robots, u)) {
      visited.add(u);
      frontier.push({ url: u, depth: 1 });
    }
  }

  while (frontier.length && pages.length < opts.maxPages && Date.now() < deadline) {
    const batch = frontier.splice(0, Math.min(opts.concurrency * 2, opts.maxPages - pages.length));
    const next: PageData[] = [];
    await pool(batch, opts.concurrency, async ({ url, depth }) => {
      if (Date.now() >= deadline) return;
      const res = await fetchUrl(url, fetchOpts);
      const page = parsePage(res, origin, depth);
      // Página que redireciona para outra já rastreada não conta de novo
      if (res.finalUrl !== url && pages.some((p) => p.url === res.finalUrl)) return;
      next.push(page);
    });
    pages.push(...next);
    const remaining = frontier;
    frontier = [];
    next.forEach(enqueueLinks);
    frontier = [...remaining, ...frontier];
  }

  // Status de links não rastreados
  const linkStatus = new Map<string, { status: number; error?: string }>();
  for (const p of pages) linkStatus.set(p.fetch.url, { status: p.fetch.status, error: p.fetch.error });
  const crawled = new Set(pages.flatMap((p) => [p.url, p.fetch.url]));
  const toCheck = [...inlinks.keys()]
    .filter((u) => !crawled.has(u) && !blockedByRobots.includes(u))
    .slice(0, opts.maxLinkChecks);
  await pool(toCheck, opts.concurrency * 2, async (url) => {
    if (Date.now() >= deadline) return;
    let res = await fetchUrl(url, { ...fetchOpts, method: "HEAD", timeoutMs: Math.min(opts.timeoutMs, 6000) });
    // Muitos servidores respondem mal a HEAD: confirma com GET
    if (res.status === 0 || res.status === 405 || res.status === 403 || res.status >= 500) {
      res = await fetchUrl(url, { ...fetchOpts, skipBody: true, timeoutMs: Math.min(opts.timeoutMs, 6000) });
    }
    linkStatus.set(url, { status: res.status, error: res.error });
  });

  const resources = await checkResources(pages, opts, fetchOpts, deadline);
  const [pageSpeed, probes] = await Promise.all([
    withDeadline(pageSpeedP, deadline, null),
    withDeadline(probesP, deadline, undefined),
  ]);

  return {
    startUrl,
    origin,
    pages,
    robots,
    sitemap,
    linkStatus,
    inlinks,
    blockedByRobots,
    durationMs: Date.now() - started,
    resources,
    probes,
    pageSpeed,
  };
}

/** Espera a promessa até o prazo do crawl (+1 s de folga); depois disso usa o valor padrão. */
function withDeadline<T>(p: Promise<T>, deadline: number, fallback: T): Promise<T> {
  const wait = Math.max(1_000, deadline - Date.now() + 1_000);
  return Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), wait).unref?.())]);
}

/**
 * Amostra de imagens, scripts e CSS: status (quebrado?), peso, formato e cache.
 * Usa HEAD (só cabeçalhos), então é rápido; os mais usados entram primeiro.
 */
async function checkResources(
  pages: PageData[],
  opts: CrawlOptions,
  fetchOpts: FetchOpts,
  deadline: number,
): Promise<Map<string, ResourceStatus>> {
  const usage = new Map<string, { kind: ResourceStatus["kind"]; usedBy: Set<string> }>();
  const add = (url: string, kind: ResourceStatus["kind"], page: string) => {
    if (!/^https?:/i.test(url)) return;
    if (!usage.has(url)) usage.set(url, { kind, usedBy: new Set() });
    usage.get(url)!.usedBy.add(page);
  };
  for (const p of pages) {
    if (!p.isHtml) continue;
    p.images.forEach((i) => add(i.src, "image", p.url));
    p.scripts?.forEach((s) => add(s.src, "script", p.url));
    p.stylesheets?.forEach((s) => add(s.href, "style", p.url));
  }
  // os mais usados primeiro, e um pouco de cada tipo
  const ranked = [...usage].sort((a, b) => b[1].usedBy.size - a[1].usedBy.size);
  const quota = opts.maxResourceChecks;
  const pick = [
    ...ranked.filter(([, v]) => v.kind === "image").slice(0, Math.ceil(quota / 2)),
    ...ranked.filter(([, v]) => v.kind !== "image").slice(0, Math.floor(quota / 2)),
  ];
  const out = new Map<string, ResourceStatus>();
  await pool(pick, opts.concurrency * 2, async ([url, v]) => {
    if (Date.now() >= deadline) return;
    let res = await fetchUrl(url, { ...fetchOpts, method: "HEAD", timeoutMs: Math.min(opts.timeoutMs, 5000) });
    if (res.status === 0 || res.status === 405 || res.status === 403) {
      res = await fetchUrl(url, { ...fetchOpts, skipBody: true, timeoutMs: Math.min(opts.timeoutMs, 5000) });
    }
    const len = Number(res.headers["content-length"]);
    out.set(url, {
      kind: v.kind,
      status: res.status,
      bytes: Number.isFinite(len) && len > 0 ? len : null,
      contentType: res.headers["content-type"] ?? null,
      cacheControl: res.headers["cache-control"] ?? null,
      encoding: res.headers["content-encoding"] ?? null,
      usedBy: [...v.usedBy].slice(0, 10),
    });
  });
  return out;
}
