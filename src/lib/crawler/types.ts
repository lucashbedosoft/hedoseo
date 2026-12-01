export interface RedirectHop {
  url: string;
  status: number;
}

export interface FetchResult {
  /** URL pedida */
  url: string;
  /** URL após seguir redirecionamentos */
  finalUrl: string;
  /** status final (0 = erro de rede/timeout) */
  status: number;
  redirectChain: RedirectHop[];
  headers: Record<string, string>;
  body: string;
  bytes: number;
  /** tempo até os headers da última resposta (ms) */
  ttfbMs: number;
  /** tempo total incluindo download do corpo (ms) */
  totalMs: number;
  error?: string;
}

export interface LinkRef {
  /** URL absoluta, sem hash */
  url: string;
  text: string;
  internal: boolean;
  nofollow: boolean;
}

export interface ImageRef {
  src: string;
  /** null = atributo alt ausente; "" = alt vazio (decorativa) */
  alt: string | null;
  lazy: boolean;
}

export interface PageData {
  url: string;
  fetch: FetchResult;
  isHtml: boolean;
  title: string | null;
  titleCount: number;
  metaDescription: string | null;
  metaDescriptionCount: number;
  metaRobots: string | null;
  xRobotsTag: string | null;
  canonical: string | null;
  canonicalCount: number;
  lang: string | null;
  viewport: string | null;
  headings: { level: number; text: string }[];
  links: LinkRef[];
  images: ImageRef[];
  jsonLd: { raw: string; valid: boolean; types: string[] }[];
  hasMicrodata: boolean;
  hreflang: { lang: string; href: string }[];
  /** recursos http:// carregados numa página https:// */
  mixedContent: string[];
  wordCount: number;
  depth: number;
}

export interface RobotsInfo {
  url: string;
  status: number;
  exists: boolean;
  body: string;
  sitemaps: string[];
  /** regras do grupo que se aplica ao nosso user-agent (ou "*") */
  rules: { allow: boolean; path: string }[];
}

export interface SitemapInfo {
  /** sitemaps tentados e seu status */
  sources: { url: string; status: number; urlCount: number; error?: string }[];
  urls: string[];
}

export interface CrawlResult {
  startUrl: string;
  origin: string;
  pages: PageData[];
  robots: RobotsInfo;
  sitemap: SitemapInfo;
  /** status de links verificados (internos não rastreados + externos) */
  linkStatus: Map<string, { status: number; error?: string }>;
  /** de onde cada URL foi linkada (para reportar origem de link quebrado) */
  inlinks: Map<string, Set<string>>;
  /** URLs que o robots.txt impediu de rastrear */
  blockedByRobots: string[];
  durationMs: number;
}

export interface CrawlOptions {
  maxPages: number;
  maxDepth: number;
  concurrency: number;
  timeoutMs: number;
  /** máximo de links (externos + internos não rastreados) checados por status */
  maxLinkChecks: number;
  /** tempo total máximo do crawl */
  budgetMs: number;
  userAgent: string;
  /** só para testes: permite localhost/IPs privados */
  allowPrivateHosts: boolean;
}

export const DEFAULT_CRAWL_OPTIONS: CrawlOptions = {
  maxPages: 30,
  maxDepth: 4,
  concurrency: 4,
  timeoutMs: 10_000,
  maxLinkChecks: 60,
  budgetMs: 45_000,
  userAgent: "Hedoseo-Bot/0.1 (+https://hedoseo.com.br/bot)",
  allowPrivateHosts: false,
};
