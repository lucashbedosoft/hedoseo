import { PERF_LIMITS } from "../checks/limits";
import { startPageError } from "./access-error";
import { ACCEPT_IMAGE, ACCEPT_LANGUAGE, fetchUrl, type FetchOpts } from "./fetch";
import { parsePage } from "./parse";
import { isAllowedByRobots, parseRobots } from "./robots";
import { fetchPageSpeed } from "./pagespeed";
import { runProbes } from "./probes";
import { loadSitemaps, sitemapCandidates } from "./sitemap";
import {
  DEFAULT_CRAWL_OPTIONS,
  type CrawlOptions,
  type CrawlResult,
  type FetchResult,
  type LinkCheck,
  type PageData,
  type PageSpeedResult,
  type ResourceStatus,
  type SiteProbes,
} from "./types";
import { decodePath, isLocaleRedirect, isPrivatePath, isSameSite, looksLikeAsset, normalizeInputUrl } from "./url";

/** Executa tarefas com limite de concorrência. */
async function pool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]);
  });
  await Promise.all(workers);
}

/** Uma URL na fila de rastreio. */
interface QueueItem {
  url: string;
  depth: number;
}

/** Fila do rastreio que intercala links e sitemap e prefere páginas de modelos diferentes. */
class CrawlQueue {
  private links: QueueItem[] = [];
  private sitemap: QueueItem[] = [];
  private perTemplate = new Map<string, number>();
  private slot = 0;

  constructor(private startPath: string) {}

  get size(): number {
    return this.links.length + this.sitemap.length;
  }

  addLink(item: QueueItem): void {
    this.links.push(item);
  }

  addSitemap(item: QueueItem): void {
    this.sitemap.push(item);
  }

  /** Conta a página como já escolhida (para a diversidade de modelos). */
  seen(url: string): void {
    const t = templateOf(url);
    this.perTemplate.set(t, (this.perTemplate.get(t) ?? 0) + 1);
  }

  /**
   * Próxima URL: 2 vindas de links para 1 do sitemap (assim produtos e posts que só estão no
   * sitemap entram na amostra) e, dentro de cada fila, a de um modelo de página menos visto
   * (ex.: depois de uma coleção, um produto), preferindo as que ficam dentro do caminho inicial.
   */
  take(): QueueItem | undefined {
    const fromSitemap = this.slot % 3 === 2;
    const primary = fromSitemap ? this.sitemap : this.links;
    const other = fromSitemap ? this.links : this.sitemap;
    this.slot++;
    const q = primary.length ? primary : other;
    if (!q.length) return undefined;
    const item = q.splice(this.pick(q), 1)[0];
    this.seen(item.url);
    return item;
  }

  /** Índice da melhor URL entre as 50 primeiras da fila (a ordem de chegada desempata). */
  private pick(q: QueueItem[]): number {
    let best = 0;
    let bestKey = Infinity;
    for (let i = 0; i < Math.min(q.length, 50); i++) {
      const outside = this.startPath !== "/" && !new URL(q[i].url).pathname.startsWith(this.startPath) ? 1_000 : 0;
      const key = outside + (this.perTemplate.get(templateOf(q[i].url)) ?? 0);
      if (key < bestKey) {
        best = i;
        bestKey = key;
        if (key === 0) break;
      }
    }
    return best;
  }
}

/**
 * Modelo aproximado da página pelo formato do caminho: "/blog/post-x" e "/blog/post-y" são do
 * mesmo modelo ("blog:2"); "/produtos/tenis" é outro ("produtos:2"); "/sobre" é "/:1".
 */
function templateOf(url: string): string {
  try {
    const segs = new URL(url).pathname.split("/").filter(Boolean).map((s) => s.toLowerCase());
    return `${segs.slice(0, -1).join("/") || "/"}:${segs.length}`;
  } catch {
    return "";
  }
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : Math.round((s[s.length / 2 - 1] + s[s.length / 2]) / 2);
};

/** Páginas acima destes tempos são medidas de novo antes de entrar no relatório. */
const RECHECK_TTFB_MS = PERF_LIMITS.ttfbMs * 0.75;
const RECHECK_TOTAL_MS = 2_250;
/** Quantas páginas lentas medimos de novo, no máximo (2 medições a mais cada, em sequência). */
const MAX_REMEASURE = 10;

/** Resposta de bloqueio anti-robô: não diz nada sobre o link existir ou não. */
function isBotBlock(res: FetchResult): boolean {
  if (res.status === 999) return true;
  if (res.headers["cf-mitigated"]) return true;
  return (res.status === 403 || res.status === 503 || res.status === 429) && /cloudflare|akamai|sucuri|imperva|incapsula/i.test(res.headers.server ?? "");
}

function toLinkCheck(res: FetchResult, origin: string): LinkCheck {
  return {
    status: res.status,
    ...(res.error && { error: res.error }),
    ...(res.errorCode && { errorCode: res.errorCode }),
    finalUrl: res.finalUrl,
    redirects: res.redirectChain.length,
    ...(res.redirectChain.length && { redirectChain: res.redirectChain }),
    ...(isLocaleRedirect(res.redirectChain, res.finalUrl) && { localeRedirect: true }),
    ...(isSameSite(res.url, origin) && !isSameSite(res.finalUrl, origin) && { offsite: true }),
    ...(isBotBlock(res) && { botBlocked: true }),
  };
}

/**
 * Crawl do site: robots.txt -> sitemap -> páginas internas (respeitando robots, fora login,
 * conta e carrinho) -> verificação de status dos links que não foram rastreados (externos e
 * excedentes) -> recursos (imagens, JS, CSS). Páginas lentas são medidas de novo.
 */
export async function crawlSite(input: string, options: Partial<CrawlOptions> = {}): Promise<CrawlResult> {
  const opts: CrawlOptions = { ...DEFAULT_CRAWL_OPTIONS, ...options };
  const started = Date.now();
  const deadline = started + opts.budgetMs;
  // reserva o fim do prazo para conferir links, recursos e medir de novo as páginas lentas
  const crawlDeadline = deadline - Math.min(8_000, opts.budgetMs * 0.15);
  const fetchOpts: FetchOpts = {
    timeoutMs: opts.timeoutMs,
    userAgent: opts.userAgent,
    allowPrivateHosts: opts.allowPrivateHosts,
    // sem preferência de idioma, como o Googlebot: o relatório vê a versão que o Google indexa
    acceptLanguage: opts.acceptLanguage ?? ACCEPT_LANGUAGE.googlebot,
  };
  /** Busca uma página; erro de rede ou 5xx ganha uma segunda tentativa (evita nota que oscila). */
  const fetchPage = async (url: string): Promise<FetchResult> => {
    const res = await fetchUrl(url, fetchOpts);
    if ((res.status === 0 && res.errorCode !== "REDIRECT_LOOP") || res.status >= 500) {
      if (Date.now() < crawlDeadline) {
        await new Promise((r) => setTimeout(r, 300));
        return fetchUrl(url, fetchOpts);
      }
    }
    return res;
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
    ? runProbes(origin, fetchOpts, first.finalUrl).catch(() => undefined)
    : Promise.resolve(undefined);

  const robotsUrl = `${origin}/robots.txt`;
  // erro de servidor ou de rede no robots.txt vira problema crítico: confirma antes
  const robotsRes = await fetchPage(robotsUrl);
  const robots = parseRobots(robotsUrl, robotsRes.status, robotsRes.body, opts.userAgent);

  const sitemap = await loadSitemaps(sitemapCandidates(origin, first.finalUrl, robots.sitemaps), fetchOpts, opts.maxSitemaps);

  const pages: PageData[] = [];
  const inlinks = new Map<string, Set<string>>();
  const visited = new Set<string>();
  const blockedByRobots: string[] = [];
  const linkStatus = new Map<string, LinkCheck>();
  const addInlink = (to: string, from: string) => {
    if (!inlinks.has(to)) inlinks.set(to, new Set());
    inlinks.get(to)!.add(from);
  };

  const firstPage = parsePage(first, origin, 0);
  pages.push(firstPage);
  visited.add(startUrl);
  visited.add(first.finalUrl);
  const queue = new CrawlQueue(new URL(first.finalUrl).pathname);
  queue.seen(first.finalUrl);

  const enqueueLinks = (page: PageData) => {
    for (const link of page.links) {
      addInlink(link.url, page.url);
      if (!link.internal || visited.has(link.url) || looksLikeAsset(link.url)) continue;
      // login, conta, carrinho, checkout, admin: não são páginas para o Google
      if (isPrivatePath(link.url)) continue;
      if (page.depth + 1 > opts.maxDepth) continue;
      visited.add(link.url);
      if (!isAllowedByRobots(robots, link.url)) {
        blockedByRobots.push(link.url);
        continue;
      }
      queue.addLink({ url: link.url, depth: page.depth + 1 });
    }
  };
  enqueueLinks(firstPage);
  // URLs do sitemap entram intercaladas com os links (descobre produtos, posts e páginas órfãs)
  for (const u of sitemap.urls) {
    if (isSameSite(u, origin) && !visited.has(u) && !looksLikeAsset(u) && !isPrivatePath(u) && isAllowedByRobots(robots, u)) {
      visited.add(u);
      queue.addSitemap({ url: u, depth: 1 });
    }
  }

  while (queue.size && pages.length < opts.maxPages && Date.now() < crawlDeadline) {
    const batch: QueueItem[] = [];
    while (batch.length < Math.min(opts.concurrency * 2, opts.maxPages - pages.length)) {
      const item = queue.take();
      if (!item) break;
      batch.push(item);
    }
    // resultados na ordem da fila (não na ordem em que as respostas chegam): rastreio determinístico
    const results: (PageData | null)[] = batch.map(() => null);
    await pool(
      batch.map((item, i) => ({ item, i })),
      opts.concurrency,
      async ({ item, i }) => {
        if (Date.now() >= crawlDeadline) return;
        const res = await fetchPage(item.url);
        // redirecionou para outro domínio (subdomínio de ajuda, login da plataforma): não é página do site
        if (!isSameSite(res.finalUrl, origin) || (res.redirectChain.length && isPrivatePath(res.finalUrl))) {
          linkStatus.set(item.url, toLinkCheck(res, origin));
          return;
        }
        results[i] = parsePage(res, origin, item.depth);
      },
    );
    const next: PageData[] = [];
    for (const page of results) {
      if (!page) continue;
      // Página que redireciona para outra rastreada em lote anterior não conta de novo (mas o
      // redirecionamento fica registrado). No mesmo lote ela fica, como sempre foi: a ordem do
      // lote é fixa, então o resultado não muda de uma rodada para outra.
      if (page.fetch.finalUrl !== page.fetch.url && pages.some((p) => p.url === page.url)) {
        linkStatus.set(page.fetch.url, toLinkCheck(page.fetch, origin));
        continue;
      }
      next.push(page);
    }
    pages.push(...next);
    next.forEach(enqueueLinks);
  }

  // Status de links não rastreados (e das páginas rastreadas, para quem consulta por URL)
  for (const p of pages) linkStatus.set(p.fetch.url, { ...toLinkCheck(p.fetch, origin), crawled: true });
  const crawled = new Set(pages.flatMap((p) => [p.url, p.fetch.url]));
  const blocked = new Set(blockedByRobots);
  const toCheck = [...inlinks.keys()]
    .filter((u) => !crawled.has(u) && !linkStatus.has(u) && !blocked.has(u) && !isPrivatePath(u))
    // internos primeiro, depois os mais linkados; o endereço desempata (mesma amostra a cada rodada)
    .sort(
      (a, b) =>
        Number(isSameSite(b, origin)) - Number(isSameSite(a, origin)) ||
        (inlinks.get(b)?.size ?? 0) - (inlinks.get(a)?.size ?? 0) ||
        (a < b ? -1 : a > b ? 1 : 0),
    )
    .slice(0, opts.maxLinkChecks);
  const linkTimeout = Math.min(opts.timeoutMs, 6000);
  const linksP = pool(toCheck, opts.concurrency * 2, async (url) => {
    if (Date.now() >= deadline) return;
    let res = await fetchUrl(url, { ...fetchOpts, method: "HEAD", timeoutMs: linkTimeout });
    // Muitos servidores respondem mal a HEAD (404 no HEAD e 200 no GET): todo erro é confirmado com GET,
    // que só baixa os cabeçalhos. Só o resultado do GET conta.
    if (res.status === 0 || res.status >= 400) {
      res = await fetchUrl(url, { ...fetchOpts, skipBody: true, timeoutMs: linkTimeout });
    }
    linkStatus.set(url, toLinkCheck(res, origin));
  });
  // em paralelo (sem rastreio rodando, o relógio não sofre com o processamento das páginas)
  const remeasureP = remeasureSlowPages(pages, fetchOpts, deadline);
  const caseP = checkCaseVariants(pages, origin, fetchOpts, deadline);

  await linksP;
  const resources = await checkResources(pages, opts, fetchOpts, deadline);
  const [pageSpeed, probes, caseVariants] = await Promise.all([
    withDeadline(pageSpeedP, deadline, null),
    withDeadline(probesP, deadline, undefined),
    withDeadline(caseP, deadline, new Map()),
    withDeadline(remeasureP, deadline, undefined),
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
    maxPages: opts.maxPages,
    caseVariants,
  };
}

/**
 * Mede de novo, em sequência, as páginas que pareceram lentas (até 2 medições a mais cada) e
 * guarda a mediana. Uma medição só, feita enquanto o robô processa outras páginas, oscila
 * demais: a mesma URL rodada duas vezes precisa dar o mesmo resultado.
 */
/** Navegador comum, só para a medição de velocidade de remeasureSlowPages. */
const VISITOR_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

async function remeasureSlowPages(pages: PageData[], fetchOpts: FetchOpts, deadline: number): Promise<void> {
  const slow = pages
    .filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300)
    .filter((p) => p.fetch.ttfbMs > RECHECK_TTFB_MS || p.fetch.totalMs > RECHECK_TOTAL_MS)
    .sort((a, b) => b.fetch.ttfbMs - a.fetch.ttfbMs || (a.url < b.url ? -1 : 1))
    .slice(0, MAX_REMEASURE);
  for (const p of slow) {
    const ttfb = [p.fetch.ttfbMs];
    const total = [p.fetch.totalMs];
    for (let k = 0; k < 2; k++) {
      const left = deadline - Date.now();
      if (left < 1_500) break;
      const r = await fetchUrl(p.url, { ...fetchOpts, timeoutMs: Math.min(fetchOpts.timeoutMs, left) });
      if (r.status !== p.fetch.status) break;
      ttfb.push(r.ttfbMs);
      total.push(r.totalMs);
    }
    // uma medição como navegador: plataformas como o Wix entregam a página do cache para visitantes
    // (20 ms) e montam de novo para robôs, inclusive o Googlebot (1,2 s). Os checks de velocidade
    // falam do visitante, então uma resposta rápida para o navegador conta.
    const left = deadline - Date.now();
    if (left >= 1_500 && ttfb.every((t) => t > RECHECK_TTFB_MS)) {
      const r = await fetchUrl(p.url, { ...fetchOpts, userAgent: VISITOR_UA, timeoutMs: Math.min(fetchOpts.timeoutMs, left) });
      if (r.status === p.fetch.status) {
        ttfb.push(r.ttfbMs);
        total.push(r.totalMs);
      }
    }
    p.fetch.ttfbSamples = ttfb;
    p.fetch.totalSamples = total;
    p.fetch.ttfbMs = median(ttfb);
    p.fetch.totalMs = median(total);
  }
}

/**
 * Para URLs com letra maiúscula (no caminho já decodificado, então "%C3%A3" não conta), testa a
 * versão em minúsculas. Se ela redireciona para a página, o site trata maiúsculas e não há o que
 * corrigir. Testa no máximo 3 páginas.
 */
async function checkCaseVariants(
  pages: PageData[],
  origin: string,
  fetchOpts: FetchOpts,
  deadline: number,
): Promise<Map<string, { variant: string; status: number; finalUrl: string }>> {
  const out = new Map<string, { variant: string; status: number; finalUrl: string }>();
  const upper = pages
    .filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300 && isSameSite(p.url, origin))
    .map((p) => p.url)
    .filter((u) => /[A-Z]/.test(decodePath(new URL(u).pathname)))
    .sort()
    .slice(0, 3);
  for (const url of upper) {
    if (Date.now() >= deadline - 1_000) break;
    const u = new URL(url);
    u.pathname = decodePath(u.pathname).toLowerCase();
    const r = await fetchUrl(u.href, { ...fetchOpts, skipBody: true, timeoutMs: Math.min(fetchOpts.timeoutMs, 5000) });
    out.set(url, { variant: u.href, status: r.status, finalUrl: r.finalUrl });
  }
  return out;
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
    // o arquivo que o navegador baixa (candidato do srcset/<picture>), não o src de reserva
    p.images.forEach((i) => add(i.effectiveSrc ?? i.src, "image", p.url));
    p.scripts?.forEach((s) => add(s.src, "script", p.url));
    p.stylesheets?.forEach((s) => add(s.href, "style", p.url));
  }
  // os mais usados primeiro, e um pouco de cada tipo; o endereço desempata (mesma amostra a cada rodada)
  const ranked = [...usage].sort((a, b) => b[1].usedBy.size - a[1].usedBy.size || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const quota = opts.maxResourceChecks;
  const pick = [
    ...ranked.filter(([, v]) => v.kind === "image").slice(0, Math.ceil(quota / 2)),
    ...ranked.filter(([, v]) => v.kind !== "image").slice(0, Math.floor(quota / 2)),
  ];
  const out = new Map<string, ResourceStatus>();
  const results: (readonly [string, ResourceStatus])[] = [];
  await pool(pick, opts.concurrency * 2, async ([url, v]) => {
    if (Date.now() >= deadline) return;
    // imagens com o Accept de navegador: a CDN entrega o formato que o visitante recebe (WebP/AVIF)
    const accept = v.kind === "image" ? ACCEPT_IMAGE : "*/*";
    const timeoutMs = Math.min(opts.timeoutMs, 5000);
    let res = await fetchUrl(url, { ...fetchOpts, accept, method: "HEAD", timeoutMs });
    // HEAD com erro (Cloudflare e rotas de API do Next respondem 404 a HEAD e 200 a GET):
    // confirma com GET, que para depois dos cabeçalhos. Só o resultado do GET conta.
    if (res.status === 0 || res.status >= 400) {
      res = await fetchUrl(url, { ...fetchOpts, accept, skipBody: true, timeoutMs });
    }
    const len = Number(res.headers["content-length"]);
    results.push([url, {
      kind: v.kind,
      status: res.status,
      bytes: Number.isFinite(len) && len > 0 ? len : null,
      contentType: res.headers["content-type"] ?? null,
      cacheControl: res.headers["cache-control"] ?? null,
      encoding: res.headers["content-encoding"] ?? null,
      usedBy: [...v.usedBy].slice(0, 10),
    }] as const);
  });
  // mapa na ordem da amostra, não na ordem de chegada das respostas
  const byUrl = new Map(results);
  for (const [url] of pick) {
    const r = byUrl.get(url);
    if (r) out.set(url, r);
  }
  return out;
}
