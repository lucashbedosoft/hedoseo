import type { CrawlResult, PageData } from "../crawler/types";
import type { Category, Issue, Severity } from "../report-types";

export interface CheckContext {
  crawl: CrawlResult;
  /** páginas HTML com resposta 2xx: onde fazem sentido os checks de conteúdo */
  htmlPages: PageData[];
}

/** O que um check encontrou. URLs vazias = nenhum problema. */
export interface CheckFinding {
  affectedUrls: string[];
  /** substitui a descrição padrão quando o detalhe depende dos dados */
  description?: string;
}

/**
 * Um check = um tipo de problema. Para adicionar um novo:
 * 1. crie (ou edite) um arquivo em src/lib/checks/
 * 2. exporte com defineCheck(...)
 * 3. registre em src/lib/checks/index.ts
 */
export interface Check {
  id: string;
  category: Category;
  severity: Severity;
  title: string;
  description: string;
  recommendation: string;
  run(ctx: CheckContext): CheckFinding | Promise<CheckFinding>;
}

export function defineCheck(check: Check): Check {
  return check;
}

export function toIssue(check: Check, finding: CheckFinding): Issue | null {
  if (!finding.affectedUrls.length) return null;
  return {
    id: check.id,
    category: check.category,
    severity: check.severity,
    title: check.title,
    description: finding.description ?? check.description,
    affectedUrls: [...new Set(finding.affectedUrls)],
    recommendation: check.recommendation,
  };
}

/** Atalho: URLs das páginas HTML que satisfazem o predicado. */
export function pagesWhere(ctx: CheckContext, pred: (p: PageData) => boolean): CheckFinding {
  return { affectedUrls: ctx.htmlPages.filter(pred).map((p) => p.url) };
}
