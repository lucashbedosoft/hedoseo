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
