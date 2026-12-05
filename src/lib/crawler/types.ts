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
  /** código técnico do erro de rede (TIMEOUT, ENOTFOUND, CERT_HAS_EXPIRED...), quando status = 0 */
  errorCode?: string;
  // ---- motor v3 (crawler) ----
  /**
   * Bytes transferidos (comprimidos), quando o servidor informa content-length junto com
   * content-encoding. Ausente quando não dá para saber (sem content-length ou sem compressão).
   */
  transferBytes?: number;
  /**
   * Medições de TTFB (ms) desta URL, feitas do nosso servidor. Páginas lentas são medidas de novo
   * em sequência (até 3 amostras) e ttfbMs/totalMs passam a ser a mediana delas.
   */
  ttfbSamples?: number[];
  /** Medições do tempo total (ms) correspondentes a ttfbSamples. */
  totalSamples?: number[];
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
  /** tem width e height no HTML (evita a página "pular" ao carregar) */
  hasDimensions?: boolean;
  /** tem srcset ou está dentro de <picture> */
  responsive?: boolean;
  /** está dentro de um link (o alt vira o texto do link) */
  inLink?: boolean;
  /** está no cabeçalho, menu ou rodapé (logo, ícones) */
  inChrome?: boolean;
  // ---- etapa 1: imagem que o navegador baixa de verdade e sinais para os checks de imagem ----
  /**
   * O arquivo que um navegador de computador (1366 px, densidade 1) baixa: o candidato do srcset/sizes
   * ou o primeiro <source> compatível do <picture>. Igual ao src quando não há alternativas.
   */
  effectiveSrc?: string;
  /** atributo src presente e vazio (src=""), sem srcset nem data-src de lazy-load */
  emptySrc?: boolean;
  /** decorativa para leitores de tela: aria-hidden, role=presentation/none ou pixel 1x1 */
  decorative?: boolean;
  /** fetchpriority declarado ("high" = o site marcou como imagem principal) */
  fetchPriority?: string;
  /**
   * Pode ser o banner/imagem principal: vem antes da segunda seção (antes do primeiro H2 depois do H1),
   * fora de menu, rodapé, tabela e depoimento, e não é ícone, avatar, logo ou selo (≤ 128 px).
   */
  heroCandidate?: boolean;
}

export interface ScriptRef {
  src: string;
  async: boolean;
  defer: boolean;
  module: boolean;
  inHead: boolean;
}

/** Objeto schema.org achatado de um bloco JSON-LD ou de microdata (um por @type encontrado). */
export interface SchemaNode {
  type: string;
  props: Record<string, unknown>;
  /** o bloco tinha @context de schema.org */
  hasContext: boolean;
  // ---- frente conteúdo/schema (etapa 1): de onde veio o nó ----
  /** formato em que o nó foi escrito (ausente em dados antigos = JSON-LD) */
  source?: "json-ld" | "microdata";
  /**
   * Propriedade do nó pai que contém este nó (ex.: "itemOffered", "author", "publisher").
   * Ausente = nó de topo (raiz do bloco ou item de @graph). Serve para não validar como
   * "produto da página" um Product que só é citado dentro de uma oferta.
   */
  parentKey?: string;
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
  // ---- campos adicionados na ampliação dos checks (todos opcionais para não quebrar dados antigos) ----
  /** meta property="og:*" e name="twitter:*" */
  social?: Record<string, string>;
  hasDoctype?: boolean;
  charset?: string | null;
  metaRefresh?: string | null;
  favicon?: boolean;
  scripts?: ScriptRef[];
  stylesheets?: { href: string; inHead: boolean }[];
  inlineScriptBytes?: number;
  inlineStyleBytes?: number;
  domElements?: number;
  largeInlineSvgBytes?: number;
  largeInlineSvgCount?: number;
  base64ImageBytes?: number;
  base64ImageCount?: number;
  /** links sem texto acessível (sem texto, aria-label, title ou img com alt) */
  emptyLinks?: string[];
  /** links com texto genérico ("clique aqui", "saiba mais") */
  genericAnchors?: string[];
  /** links target=_blank para fora sem rel=noopener/noreferrer */
  unsafeBlankLinks?: number;
  buttonsWithoutText?: number;
  inputsWithoutLabel?: number;
  iframesWithoutTitle?: number;
  iframes?: number;
  positiveTabindex?: number;
  duplicateIds?: string[];
  deprecatedTags?: string[];
  plugins?: number;
  framesets?: number;
  /** links para AMP, paginação, etc. */
  ampHtml?: string | null;
  relNext?: string | null;
  relPrev?: string | null;
  /** meta name="author", article:published_time/modified_time */
  author?: string | null;
  publishedTime?: string | null;
  modifiedTime?: string | null;
  schema?: SchemaNode[];
  /** canonical como escrito no HTML (para ver se é relativa) */
  canonicalRaw?: string | null;
  /** canonical fora do <head> */
  canonicalInBody?: boolean;
  /** forms com campo de senha */
  passwordForm?: boolean;
  /** forms que enviam para http:// */
  insecureFormAction?: boolean;
  /** texto do corpo, normalizado (para conteúdo duplicado) */
  textHash?: string;
  /** impressão digital de 64 bits (2 x 32) para quase-duplicados */
  simhash?: [number, number];
  /** caracteres de texto / bytes de HTML */
  textRatio?: number;
  /** maior bloco de texto sem subtítulo (palavras) */
  longestUnbrokenText?: number;
  loremIpsum?: boolean;
  /** shell de app JS (div#root/#app vazia, quase sem texto) */
  jsShell?: boolean;
  /** noscript com conteúdo relevante */
  hasNoscript?: boolean;
  /** quantos links de saída a página tem no total */
  outlinks?: number;
  /** meta robots com nosnippet / max-snippet:0 (some dos resumos do Google e das IAs) */
  nosnippet?: boolean;
  /** frases que indicam data no conteúdo visível (para conteúdo antigo) */
  yearsMentioned?: number[];
  /** links para http:// do próprio site numa página https */
  httpInternalLinks?: string[];
  /** formatos de vídeo embutidos */
  videos?: number;
  /** tem <main> ou role=main */
  hasMain?: boolean;

  // ---- frente conteúdo/schema/IA (etapa 1): sinais para não acusar o que não é verdade ----
  /** tipo de página pelo <body class> do WordPress: post, página estática ou listagem (categoria, tag, arquivo) */
  wpTemplate?: "post" | "page" | "listing" | null;
  /** quantos elementos <article> a página tem (listagens costumam ter vários) */
  articleElements?: number;
  /** autor indicado fora do schema: rel=author, itemprop=author, link para /autor(es)/, bloco "author"/"byline" */
  authorSignal?: boolean;
  /** data indicada fora do schema: <time datetime>, itemprop=datePublished ou "Publicado em ..." no texto */
  dateSignal?: boolean;
  /** palavras do conteúdo principal (sem cabeçalho, menu, rodapé e barra lateral) */
  mainWordCount?: number;
  /** simhash do conteúdo principal; só existe com 150 palavras principais ou mais */
  mainSimhash?: [number, number];
  /** blocos JSON-LD que usam "type" no lugar de "@type" (o Google ignora o bloco): o valor de "type" */
  jsonLdUntyped?: string[];
  /** framework de JavaScript que monta a página no navegador (Next.js, Nuxt, React...) */
  jsFramework?: string | null;
  /** contêineres vazios (div, section, li sem texto nem filhos): esqueleto que o JavaScript preenche */
  emptyContainers?: number;
  // ---- etapa 1: imagens ----
  /** imagens com <link rel="preload" as="image"> (o arquivo escolhido para computador), sem SVG */
  preloadImages?: string[];
  // ---- checks rígidos (SEO + GEO) ----
  /**
   * Perguntas do FAQPage/QAPage em JSON-LD comparadas com o texto da página: total de perguntas e
   * as que não aparecem no texto (o Google exige que o conteúdo marcado esteja na página).
   */
  faqVisibility?: { total: number; missing: string[] };
  /** H2/H3 escritos como pergunta sem resposta logo abaixo (menos de 20 palavras até o próximo subtítulo) */
  unansweredQuestions?: string[];
}

export interface RobotsInfo {
  url: string;
  status: number;
  exists: boolean;
  body: string;
  sitemaps: string[];
  /** regras do grupo que se aplica ao nosso user-agent (ou "*") */
  rules: { allow: boolean; path: string }[];
  /** todos os grupos (para checar robôs de IA) */
  groups?: { agents: string[]; rules: { allow: boolean; path: string }[] }[];
}

/** De onde veio o endereço do sitemap: robots.txt, endereço padrão que tentamos, ou filho de um índice. */
export type SitemapOrigin = "robots" | "guess" | "child";

export interface SitemapInfo {
  /** sitemaps tentados e seu status */
  sources: {
    url: string;
    status: number;
    urlCount: number;
    error?: string;
    bytes?: number;
    // ---- motor v3 (crawler) ----
    /** declarado no robots.txt, endereço padrão tentado ou filho de um sitemap index */
    origin?: SitemapOrigin;
    /** sitemap index que listou este (só para origin = "child") */
    parent?: string;
    /** é um sitemap index válido (lista outros sitemaps) */
    isIndex?: boolean;
    /** endereço padrão que tentamos e que respondeu uma página comum (HTML), não um sitemap */
    notSitemap?: boolean;
  }[];
  urls: string[];
  /** URLs com <lastmod>, por URL */
  lastmod?: Record<string, string>;
  /** URLs que aparecem em mais de um sitemap */
  repeated?: string[];
  /** paramos de ler antes do fim (muitos sitemaps ou URLs): a lista não está completa */
  truncated?: boolean;
}

export interface CrawlResult {
  startUrl: string;
  origin: string;
  pages: PageData[];
  robots: RobotsInfo;
  sitemap: SitemapInfo;
  /** status de links verificados (internos não rastreados + externos) */
  linkStatus: Map<string, LinkCheck>;
  /** de onde cada URL foi linkada (para reportar origem de link quebrado) */
  inlinks: Map<string, Set<string>>;
  /** URLs que o robots.txt impediu de rastrear */
  blockedByRobots: string[];
  durationMs: number;
  /** status/peso de imagens, JS e CSS verificados (amostra) */
  resources?: Map<string, ResourceStatus>;
  /** testes do site como um todo (http->https, www, 404 falso, llms.txt) */
  probes?: SiteProbes;
  /** métricas do Google PageSpeed Insights da página inicial (null = indisponível) */
  pageSpeed?: PageSpeedResult | null;
  // ---- motor v3 (crawler) ----
  /** máximo de páginas que esta auditoria podia rastrear (para a cobertura no relatório) */
  maxPages?: number;
  /** a leitura parou pelo tempo máximo, com páginas ainda na fila */
  timedOut?: boolean;
  /**
   * Teste da versão em minúsculas de URLs com maiúsculas: URL pedida -> resposta da variante.
   * Se a variante redireciona para a página, o site já trata maiúsculas e não há problema.
   */
  caseVariants?: Map<string, { variant: string; status: number; finalUrl: string }>;
}

/** Resultado da checagem de um link (HEAD e, se preciso, GET; só vale o GET). */
export interface LinkCheck {
  status: number;
  error?: string;
  // ---- motor v3 (crawler) ----
  /** código técnico do erro de rede (TIMEOUT, ENOTFOUND...) quando status = 0 */
  errorCode?: string;
  /** endereço final depois dos redirecionamentos */
  finalUrl?: string;
  /** quantos redirecionamentos houve até o endereço final */
  redirects?: number;
  /** os saltos (URL e status de cada redirecionamento), quando houve */
  redirectChain?: RedirectHop[];
  /** a cadeia era só negociação de idioma (?hl=pt-br, /en-US/) */
  localeRedirect?: boolean;
  /** o endereço é do site, mas leva para outro domínio (ex.: /help -> helpdesk.site.com) */
  offsite?: boolean;
  /** é uma página rastreada (o status veio do rastreio, não de HEAD/GET) */
  crawled?: boolean;
  /** resposta de bloqueio anti-robô (Cloudflare challenge, 999 do LinkedIn): não dá para saber se existe */
  botBlocked?: boolean;
}

export interface ResourceStatus {
  kind: "image" | "script" | "style";
  status: number;
  bytes: number | null;
  contentType: string | null;
  cacheControl: string | null;
  encoding: string | null;
  /** páginas que usam o recurso */
  usedBy: string[];
}

export interface ProbeResult {
  url: string;
  status: number;
  finalUrl: string;
  redirects: number;
  body?: string;
  // ---- motor v3 (crawler) ----
  /** cadeia de redirecionamentos da sonda (URL e status de cada salto) */
  redirectChain?: RedirectHop[];
  /** canonical declarada na resposta (só na sonda http://, para saber se aponta para https) */
  canonical?: string | null;
}

export interface SiteProbes {
  /** a versão http:// da home */
  http?: ProbeResult;
  /** a home no host alternativo (com/sem www) */
  altHost?: ProbeResult;
  /** URL que não deveria existir (detecta 404 falso) */
  notFound?: ProbeResult;
  llmsTxt?: ProbeResult;
  /** links do próprio site listados no /llms.txt (amostra): status final e se a página tem noindex */
  llmsTxtLinks?: { url: string; status: number; noindex: boolean }[];
  /** dias até o certificado vencer (null = não deu para ver) */
  certDaysLeft?: number | null;
  /** versão do TLS negociada */
  tlsVersion?: string | null;
  /** motivo do navegador não confiar no certificado (null = confiável ou não testado) */
  certError?: string | null;
  // ---- motor v3 (crawler) ----
  /** a raiz do domínio (https://site/), testada quando a auditoria começou num caminho (/blog/) */
  root?: ProbeResult;
}

export interface PageSpeedMetric {
  /** valor em ms (CLS sem unidade) */
  value: number;
  category: "FAST" | "AVERAGE" | "SLOW" | null;
}

export interface PageSpeedResult {
  url: string;
  strategy: "mobile" | "desktop";
  /** dados reais de usuários do Chrome (CrUX); null = site sem tráfego suficiente */
  field: { lcp?: PageSpeedMetric; inp?: PageSpeedMetric; cls?: PageSpeedMetric; fcp?: PageSpeedMetric; ttfb?: PageSpeedMetric } | null;
  /** nota 0-100 do Lighthouse por categoria */
  scores: { performance?: number; accessibility?: number; bestPractices?: number; seo?: number };
  /** auditorias do Lighthouse que falharam: id -> resumo */
  audits: Record<string, { title: string; score: number | null; displayValue?: string; savingsMs?: number; savingsBytes?: number; items?: string[] }>;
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
  /** máximo de imagens/JS/CSS checados por status e peso */
  maxResourceChecks: number;
  /** consulta o Google PageSpeed Insights (Core Web Vitals reais) em paralelo */
  pageSpeed: boolean;
  /** idioma dos textos que o PageSpeed devolve (pt_BR ou en) */
  pageSpeedLocale?: "pt_BR" | "en";
  /** testes do site inteiro (http, www, 404 falso, llms.txt, certificado) */
  probes: boolean;
  /** quantos sitemaps ler no máximo (sitemap index conta) */
  maxSitemaps?: number;
  // ---- motor v3 (crawler) ----
  /**
   * Accept-Language das páginas. Padrão: vazio, como o Googlebot (sites que escolhem o idioma pelo
   * navegador entregam a versão principal). Nunca "*" (o fetch do Node manda "*" se faltar).
   */
  acceptLanguage?: string;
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
  maxResourceChecks: 40,
  pageSpeed: true,
  probes: true,
};
