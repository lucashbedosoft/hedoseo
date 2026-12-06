/**
 * Contrato do relatório entre backend (crawler/checks) e a interface 3D.
 * Acordado com a thread da UI. Mudanças aqui quebram a UI: altere os dois lados.
 */
export type Severity = "critical" | "warning" | "notice";

/**
 * Quanto um problema pesa no tráfego, em três níveis. Substitui o valor em R$ quando o usuário não
 * informou os números do negócio: sem tráfego real, um valor em reais seria chute.
 */
export type Impact = "high" | "medium" | "low";

export type Category =
  | "crawlability"
  | "indexability"
  | "performance"
  | "onpage"
  | "links"
  | "structured-data"
  | "security"
  | "mobile"
  | "images"
  | "social"
  | "accessibility"
  | "ai-search";

export interface Issue {
  /** id estável do check que gerou o problema, ex: "missing-title" */
  id: string;
  category: Category;
  severity: Severity;
  title: string;
  description: string;
  affectedUrls: string[];
  recommendation: string;
  /**
   * "Conserta pra mim": a correção pronta para copiar e colar.
   * Ausente = ainda não há gerador para este check (a `recommendation` continua valendo).
   */
  fix?: IssueFix;
  /**
   * Quanto este problema pode estar custando por mês (estimativa). Só existe quando o usuário
   * informou os números do negócio (visitas, conversão, ticket); sem eles, use `impact`.
   */
  loss?: LossRange;
  /** Peso do problema no tráfego (alto/médio/baixo), sempre presente em relatórios novos. */
  impact?: Impact;
  /**
   * Dica: boa prática sem efeito comprovado no ranking. Aparece no relatório, mas não tira
   * pontos da nota, não entra na perda estimada e não conta como "problema" nos totais.
   */
  advisory?: boolean;
  /**
   * Prova do problema para repassar ao dev: uma URL de exemplo, o status HTTP que ela devolveu e,
   * quando o check olha um header, o nome e o valor dele (ausente = header não veio).
   */
  evidence?: IssueEvidence;
}

/** Um trecho pronto para colar, ligado (ou não) a uma página específica. */
export interface FixItem {
  /** página onde aplicar; ausente = vale para o site todo */
  url?: string;
  /** o que é este trecho, em português simples */
  label: string;
  /** o código ou texto pronto para colar */
  code: string;
  /** onde colar: no HTML da página, num arquivo novo, na config do servidor ou só texto */
  kind: "html" | "file" | "server" | "text";
}

export interface IssueEvidence {
  url: string;
  status: number;
  header?: string;
  value?: string;
  snippet?: string;
}

export interface IssueFix {
  /** passo a passo curto, para quem não é técnico */
  howTo: string;
  items: FixItem[];
  /** quantas páginas ficaram de fora da lista (para não inflar a resposta) */
  moreItems: number;
  /**
   * Prompts prontos para colar numa IA, já com a URL, o código atual e a instrução exata.
   * Um por destino (editor de código, ChatGPT/WordPress, servidor, texto).
   */
  prompts: FixPrompt[];
  /**
   * true = correção existe, mas o plano não libera (Grátis). Neste caso `items` e `prompts`
   * vêm vazios e `howTo` traz o convite para assinar.
   */
  locked?: boolean;
}

export type PromptTarget =
  /** Cursor, Claude Code, Copilot, Lovable, v0: quem tem o código do site aberto */
  | "code-editor"
  /** ChatGPT, Gemini, Claude no navegador: para quem mexe pelo painel (WordPress, Wix, Shopify) */
  | "chat"
  /** configuração de hospedagem, Vercel, Apache, Nginx, Cloudflare */
  | "server"
  /** escrever ou reescrever textos (títulos, descrições, artigos) */
  | "content";

export interface FixPrompt {
  target: PromptTarget;
  /** nome do destino para a tela, ex: "Editor de código com IA (Cursor, Claude Code)" */
  label: string;
  prompt: string;
}

/** Faixa em reais por mês. Sempre uma estimativa, nunca um valor medido. */
export interface LossRange {
  /** visitas perdidas por mês (valor central) */
  visits: number;
  minBRL: number;
  maxBRL: number;
}

/** Premissas usadas na conta de perda em R$; o usuário pode trocar pelas dele. */
export interface LossAssumptions {
  monthlyVisits: number;
  /** 0-1, ex: 0.02 = 2% das visitas viram venda/contato */
  conversionRate: number;
  /** valor médio de uma venda ou cliente, em reais */
  averageTicketBRL: number;
  /** true = o usuário informou os números; false = usamos os padrões */
  provided: boolean;
}

export interface ReportLoss extends LossRange {
  assumptions: LossAssumptions;
  /** frase pronta para a tela, já com o aviso de que é estimativa */
  headline: string;
}

export interface CrawlCoverage {
  /** páginas HTML rastreadas */
  crawled: number;
  /** URLs únicas encontradas nos sitemaps (0 = sem sitemap legível) */
  sitemapUrls: number;
  /** máximo de páginas que o plano permitia nesta auditoria */
  limit: number;
  /** páginas que responderam com erro (4xx/5xx) ou não abriram */
  failed?: number;
  /** URLs que o robots.txt proibiu de ler */
  blockedByRobots?: number;
  /** por que a leitura parou: chegou ao limite do plano, ao tempo máximo ou leu tudo que achou */
  stopReason?: "limit" | "time" | "complete";
  /** de onde vêm as métricas de velocidade: dados reais do Chrome (campo), laboratório ou nenhuma */
  speedSource?: "field" | "lab" | "none";
}

export interface CategoryScore {
  category: Category;
  /** 0-100 */
  score: number;
}

export interface LinkGraphNode {
  url: string;
  path: string;
  depth: number;
  inlinks: number;
  outlinks: number;
  orphan?: boolean;
}

export interface LinkGraphEdge {
  from: string;
  to: string;
}

export interface InternalLinkGraph {
  totalPages: number;
  totalEdges: number;
  maxDepth: number;
  orphanCount: number;
  nodes: LinkGraphNode[];
  edges: LinkGraphEdge[];
}

export interface CompetitorCategoryDelta {
  category: Category;
  yours: number;
  theirs: number;
}

export interface CompetitorComparison {
  url: string;
  scannedAt: string;
  score: number;
  geoScore?: number;
  pagesCrawled: number;
  totals: { critical: number; warning: number; notice: number };
  categories: CompetitorCategoryDelta[];
  onlyYours: { id: string; severity: Severity; title: string }[];
  onlyTheirs: { id: string; severity: Severity; title: string }[];
  sharedCount: number;
}

export interface AuditReport {
  url: string;
  /** ISO 8601 */
  scannedAt: string;
  pagesCrawled: number;
  /** 0-100 */
  score: number;
  categories: CategoryScore[];
  issues: Issue[];
  /**
   * Perda total estimada somando os problemas (sem contar duas vezes a mesma página).
   * Só existe quando o usuário informou os números do negócio.
   */
  loss?: ReportLoss;
  /** Quanto do site foi analisado: páginas rastreadas, URLs conhecidas (sitemap) e o limite do plano. */
  coverage?: CrawlCoverage;
  /** Endereços finais das páginas HTML lidas com sucesso, para comparar auditorias. */
  auditedHtmlUrls?: string[];
  /** quantas verificações rodaram nesta auditoria (para a tela: "verificamos N pontos") */
  checksRun?: number;
  checksTotal?: number;
  checksFailed?: number;
  durationMs?: number;
  /** versão do conjunto de verificações (ver ENGINE_VERSION em checks/types.ts) */
  engineVersion?: number;
  /** a velocidade real do Google (PageSpeed) entrou nesta auditoria */
  pageSpeed?: boolean;
  /** preparo do site para ChatGPT, Gemini, Claude e Perplexity (ausente em relatórios antigos) */
  geo?: GeoSummary;
  /** se o Pro vale a pena para este site, com o motivo (honesto: pode dizer que o Grátis basta) */
  planAdvice?: PlanAdvice;
  /** idioma dos textos (ausente em relatórios antigos = português) */
  lang?: "pt" | "en";
  /** Grafo de links internos entre páginas rastreadas. */
  linkGraph?: InternalLinkGraph;
  /** Comparação com um concorrente auditado junto. */
  competitor?: CompetitorComparison;
  /** O site secundário falhou, mas o relatório principal está disponível. */
  competitorUnavailable?: boolean;
  /**
   * Só na visão de quem é dono do site (logado): os problemas que a pessoa silenciou. Saem de `issues`,
   * da nota, do impacto e da saúde das páginas, e aparecem num grupo recolhido. O relatório guardado não muda.
   */
  muted?: Issue[];
  /** Host do site (minúsculas, sem "www."): presente só quando a pessoa pode silenciar avisos neste relatório. */
  mutedSite?: string;
}

/** Um item do bloco de GEO: pronto, parcial, com problema ou não deu para conferir. */
export interface GeoItem {
  id: string;
  label: string;
  status: "pass" | "warn" | "fail" | "unknown";
  /** frase pronta para a tela */
  detail: string;
  /** item opcional (llms.txt, robôs de treino): não conta no resumo */
  optional?: boolean;
}

/** GEO (otimização para IAs): llms.txt, JSON-LD e liberação dos robôs de IA no robots.txt. */
export interface GeoSummary {
  /** 0-100: fração dos itens conferidos que estão prontos (parcial vale metade) */
  score: number;
  passed: number;
  total: number;
  items: GeoItem[];
}

export interface PlanAdvice {
  recommendPro: boolean;
  /** frase pronta para a tela */
  headline: string;
  reasons: string[];
}

export const CATEGORIES: Category[] = [
  "crawlability",
  "indexability",
  "performance",
  "onpage",
  "links",
  "structured-data",
  "security",
  "mobile",
  "images",
  "social",
  "accessibility",
  "ai-search",
];

/** Um problema mostrado na prévia grátis: sem a lista completa de URLs afetadas. */
export interface PreviewIssue {
  id: string;
  category: Category;
  severity: Severity;
  title: string;
  description: string;
  recommendation: string;
  affectedCount: number;
  /** Uma URL de exemplo, para o usuário reconhecer o problema no próprio site. */
  exampleUrl: string | null;
  impact?: Impact;
  advisory?: boolean;
  /** Correção de template: pega metade ou mais das páginas (ver isTemplateIssue). */
  template?: boolean;
}

/**
 * Resultado parcial da auditoria grátis (POST /api/audit/free), usado como isca de cadastro.
 * O corte é feito no servidor: o relatório completo não chega ao navegador.
 */
export interface FreeAuditPreview {
  url: string;
  scannedAt: string;
  pagesCrawled: number;
  score: number;
  categories: CategoryScore[];
  /** Contagem de problemas (dicas fora). `advisory` = quantas dicas, à parte. */
  totals: { issues: number; critical: number; warning: number; notice: number; advisory?: number };
  /** Quantos problemas (dicas fora) há de cada impacto: o resumo quando não há perda em R$. */
  impact?: Record<Impact, number>;
  /** Os problemas mais urgentes, já em ordem de prioridade. */
  topIssues: PreviewIssue[];
  /** Os demais problemas encontrados: só nome e gravidade (detalhes ficam para a conta). */
  otherIssues: { severity: Severity; category: Category; title: string; impact?: Impact; advisory?: boolean }[];
  /** Perda estimada por mês, somando todos os problemas. Só existe com os números do usuário. */
  loss?: { minBRL: number; maxBRL: number; headline: string };
  /** Preparo do site para as IAs (GEO). */
  geo?: GeoSummary;
  /** Problemas que ficam bloqueados até o cadastro, por gravidade (dicas fora). */
  locked: { issues: number; critical: number; warning: number; notice: number };
  /** quantas verificações rodaram */
  checksRun?: number;
  planAdvice?: PlanAdvice;
  /** idioma dos textos (ausente em relatórios antigos = português) */
  lang?: "pt" | "en";
  /** Grafo de links internos entre páginas rastreadas. */
  linkGraph?: InternalLinkGraph;
  /** Comparação com um concorrente auditado junto. */
  competitor?: CompetitorComparison;
}
