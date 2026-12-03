import { ALL_CHECKS, PAGESPEED_CHECK_IDS } from "./checks";
import { ENGINE_VERSION, type Check } from "./checks/types";
import { toIssue } from "./checks/types";
import { crawlSite } from "./crawler/crawler";
import type { CrawlOptions, CrawlResult } from "./crawler/types";
import type { AuditReport, Issue, Severity } from "./report-types";
import { buildFix, createFixContext } from "./fixes";
import { buildGeo } from "./geo";
import { estimateLoss, type BusinessInput } from "./loss";
import { planAdvice } from "./plan-advice";
import type { Lang } from "./lang";
import { scoreReport } from "./scoring";

const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, warning: 1, notice: 2 };

/** Roda os checks sobre um crawl já feito (separado para facilitar testes). */
export async function runChecks(crawl: CrawlResult, checks: Check[] = ALL_CHECKS, lang: Lang = "pt"): Promise<Issue[]> {
  const htmlPages = crawl.pages.filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300);
  const ctx = { crawl, htmlPages, lang };
  const issues: Issue[] = [];
  for (const check of checks) {
    try {
      const issue = toIssue(check, await check.run(ctx), lang);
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

/**
 * Monta o relatório: nota, correção pronta ("Conserta pra mim") e perda estimada em R$.
 * O relatório sai completo; o corte por plano é feito na borda (ver plan-features.ts).
 */
export function buildReport(crawl: CrawlResult, rawIssues: Issue[], business: BusinessInput = {}, lang: Lang = "pt"): AuditReport {
  const { score, categories } = scoreReport(rawIssues, crawl.pages.length);
  const fixCtx = createFixContext(crawl, lang);
  const { perIssue, total } = estimateLoss(rawIssues, crawl.pages.length, business, lang, new Set(crawl.sitemap.urls).size);
  const issues = rawIssues.map((issue) => {
    let fix;
    try {
      fix = buildFix(issue, fixCtx);
    } catch (err) {
      // Um gerador com bug não derruba a auditoria: o problema sai só com a recomendação
      console.error(`[audit] correção de ${issue.id} falhou`, err);
    }
    return { ...issue, ...(fix && { fix }), loss: perIssue.get(issue) };
  });
  return {
    url: crawl.startUrl,
    scannedAt: new Date().toISOString(),
    pagesCrawled: crawl.pages.length,
    coverage: {
      crawled: crawl.pages.filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300).length,
      sitemapUrls: new Set(crawl.sitemap.urls).size,
      limit: crawl.maxPages ?? crawl.pages.length,
    },
    score,
    categories,
    issues,
    loss: total,
    checksRun: countChecksRun(crawl),
    engineVersion: ENGINE_VERSION,
    pageSpeed: !!crawl.pageSpeed,
    geo: buildGeo(crawl, lang),
    planAdvice: planAdvice({ issues, loss: total }, lang),
    lang,
  };
}

/** Verificações que de fato rodaram: as do Google PageSpeed só contam quando a API respondeu. */
export function countChecksRun(crawl: CrawlResult, checks: Check[] = ALL_CHECKS): number {
  return checks.filter((c) => crawl.pageSpeed || !PAGESPEED_CHECK_IDS.has(c.id)).length;
}

export async function runAudit(
  url: string,
  options: Partial<CrawlOptions> = {},
  business: BusinessInput = {},
  lang: Lang = "pt",
): Promise<AuditReport> {
  const crawl = await crawlSite(url, { pageSpeedLocale: lang === "en" ? "en" : "pt_BR", ...options });
  return buildReport(crawl, await runChecks(crawl, ALL_CHECKS, lang), business, lang);
}
