import { ALL_CHECKS } from "./checks";
import type { Check } from "./checks/types";
import { toIssue } from "./checks/types";
import { crawlSite } from "./crawler/crawler";
import type { CrawlOptions, CrawlResult } from "./crawler/types";
import type { AuditReport, Issue, Severity } from "./report-types";
import { scoreReport } from "./scoring";

const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, warning: 1, notice: 2 };

/** Roda os checks sobre um crawl já feito (separado para facilitar testes). */
export async function runChecks(crawl: CrawlResult, checks: Check[] = ALL_CHECKS): Promise<Issue[]> {
  const htmlPages = crawl.pages.filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300);
  const ctx = { crawl, htmlPages };
  const issues: Issue[] = [];
  for (const check of checks) {
    try {
      const issue = toIssue(check, await check.run(ctx));
      if (issue) issues.push(issue);
    } catch (err) {
      // Um check com bug não derruba a auditoria inteira
      console.error(`[audit] check ${check.id} falhou`, err);
    }
  }
  return issues.sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.affectedUrls.length - a.affectedUrls.length,
  );
}

export function buildReport(crawl: CrawlResult, issues: Issue[]): AuditReport {
  const { score, categories } = scoreReport(issues, crawl.pages.length);
  return {
    url: crawl.startUrl,
    scannedAt: new Date().toISOString(),
    pagesCrawled: crawl.pages.length,
    score,
    categories,
    issues,
  };
}

export async function runAudit(url: string, options: Partial<CrawlOptions> = {}): Promise<AuditReport> {
  const crawl = await crawlSite(url, options);
  return buildReport(crawl, await runChecks(crawl));
}
