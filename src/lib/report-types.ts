/**
 * Contrato do relatório entre backend (crawler/checks) e a interface 3D.
 * Acordado com a thread da UI. Mudanças aqui quebram a UI: altere os dois lados.
 */
export type Severity = "critical" | "warning" | "notice";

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
  /** Quanto este problema pode estar custando por mês (estimativa). */
  loss?: LossRange;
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

export interface CategoryScore {
  category: Category;
  /** 0-100 */
  score: number;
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
  /** perda total estimada somando os problemas (sem contar duas vezes a mesma página) */
  loss?: ReportLoss;
  /** quantas verificações rodaram nesta auditoria (para a tela: "verificamos N pontos") */
  checksRun?: number;
  /** versão do conjunto de verificações (ver ENGINE_VERSION em checks/types.ts) */
  engineVersion?: number;
  /** a velocidade real do Google (PageSpeed) entrou nesta auditoria */
  pageSpeed?: boolean;
  /** se o Pro vale a pena para este site, com o motivo (honesto: pode dizer que o Grátis basta) */
  planAdvice?: PlanAdvice;
  /** idioma dos textos do relatório ("pt" quando ausente) */
  lang?: "pt" | "en";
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
  /** onde o problema pesa: no Google/Bing, nas respostas de IA, ou nos dois */
  affects: ("google" | "ai")[];
  /** perda estimada por mês (estimativa) */
  loss?: LossRange;
  /** correção completa com os prompts: vem só no problema liberado no plano Grátis */
  fix?: IssueFix;
  /** a correção e os prompts existem, mas estão no Pro */
  locked?: boolean;
  /** quantos prompts prontos este problema tem (para mostrar o que está bloqueado) */
  promptCount?: number;
}

/** Problema que ficou fora da prévia: só o nome e o tamanho, sem páginas nem correção. */
export interface LockedPreviewIssue {
  id: string;
  title: string;
  severity: Severity;
  category: Category;
  affectedCount: number;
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
  totals: { issues: number; critical: number; warning: number; notice: number };
  /** Os problemas mais urgentes, já em ordem de prioridade. */
  topIssues: PreviewIssue[];
  /** Problemas que ficam bloqueados até o cadastro, por gravidade. */
  locked: { issues: number; critical: number; warning: number; notice: number };
  /** nomes dos problemas bloqueados (até 12), para o visitante ver o que o Pro destrava */
  lockedIssues?: LockedPreviewIssue[];
  /** quantas verificações rodaram */
  checksRun?: number;
  planAdvice?: PlanAdvice;
  /** checklist da página inicial (title, description, headings, canonical, OG, robots, sitemap, tempo, JSON-LD, IA) */
  checklist?: ChecklistItem[];
  /** quanto a análise levou, em ms */
  durationMs?: number;
  /** idioma dos textos ("pt" quando ausente) */
  lang?: "pt" | "en";
}

export type ChecklistStatus = "pass" | "warn" | "fail";

/** Um item verificado na página inicial, com o que achamos e por que importa. */
export interface ChecklistItem {
  id: string;
  /** "search" = Google e Bing; "ai" = citação em ChatGPT, Perplexity, Gemini (GEO) */
  group: "search" | "ai";
  label: string;
  status: ChecklistStatus;
  /** o que encontramos, com o valor real (ex.: o título e o tamanho) */
  found: string;
  /** impacto na busca ou na IA, em uma frase */
  impact: string;
}
