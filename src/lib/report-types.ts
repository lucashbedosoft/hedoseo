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
  | "mobile";

export interface Issue {
  /** id estável do check que gerou o problema, ex: "missing-title" */
  id: string;
  category: Category;
  severity: Severity;
  title: string;
  description: string;
  affectedUrls: string[];
  recommendation: string;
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
}
