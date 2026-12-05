import { ALL_CHECKS, PAGESPEED_CHECK_IDS } from "./checks";
import { ENGINE_VERSION, type Check } from "./checks/types";
import { toIssue } from "./checks/types";
import { crawlSite } from "./crawler/crawler";
import type { CrawlOptions, CrawlResult } from "./crawler/types";
import type { AuditReport, Impact, Issue, IssueEvidence, Severity } from "./report-types";
import { priorityRank } from "./report-meta";
import { buildFix, createFixContext } from "./fixes";
import { buildGeo } from "./geo";
import { computeImpact, estimateLoss, type BusinessInput } from "./loss";
import { planAdvice } from "./plan-advice";
import type { Lang } from "./lang";
import { isBlocker, scoreReport } from "./scoring";

const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, warning: 1, notice: 2 };
const IMPACT_ORDER: Record<Impact, number> = { high: 0, medium: 1, low: 2 };

/**
 * Ordem do relatório: problemas antes das dicas, depois gravidade (com o empurrão de template),
 * impacto e páginas afetadas. `htmlPages` = páginas HTML rastreadas com sucesso; 0 desliga o template.
 */
export function byPriority(a: Issue, b: Issue, htmlPages = 0): number {
  return (
    Number(!!a.advisory) - Number(!!b.advisory) ||
    priorityRank(a, htmlPages) - priorityRank(b, htmlPages) ||
    IMPACT_ORDER[a.impact ?? "low"] - IMPACT_ORDER[b.impact ?? "low"] ||
    b.affectedUrls.length - a.affectedUrls.length
  );
}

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

/** Header que prova cada problema vindo da resposta HTTP (null = só o status já prova). */
const EVIDENCE_HEADER: Record<string, string | null> = {
  "page-4xx": null,
  "page-5xx": null,
  "page-unreachable": null,
  "page-blocked-bot": null,
  "site-root-down": null,
  "broken-internal-links": null,
  "broken-external-links": null,
  "soft-404": "content-type",
  "charset-missing": "content-type",
  "redirect-chain": "location",
  "temporary-redirect": "location",
  "redirect-loop": "location",
  "redirect-to-error": "location",
  "soft-404-redirect": "location",
  "internal-links-to-redirects": "location",
  noindex: "x-robots-tag",
  "nofollow-page": "x-robots-tag",
  "robots-directives-conflict": "x-robots-tag",
  "ai-nosnippet": "x-robots-tag",
  "no-compression": "content-encoding",
  "no-hsts": "strict-transport-security",
  "hsts-weak": "strict-transport-security",
  "no-x-content-type-options": "x-content-type-options",
  "no-clickjacking-protection": "x-frame-options",
  "no-csp": "content-security-policy",
  "no-referrer-policy": "referrer-policy",
  "server-version-exposed": "server",
  "insecure-cookies": "set-cookie",
};

/**
 * Prova de um problema com a resposta que o crawler já guardou (sem buscar de novo): a primeira URL
 * afetada, o status e o header relevante. Sem resposta guardada para a URL = sem prova.
 */
export function evidenceFor(issue: Issue, crawl: CrawlResult): IssueEvidence | undefined {
  if (!(issue.id in EVIDENCE_HEADER)) return undefined;
  const url = issue.affectedUrls[0];
  if (!url) return undefined;
  const header = EVIDENCE_HEADER[issue.id];
  const page = crawl.pages.find((p) => p.url === url || p.fetch.url === url || p.fetch.finalUrl === url);
  if (!page) {
    const link = crawl.linkStatus.get(url);
    return link && !header ? { url, status: link.status } : undefined;
  }
  const f = page.fetch;
  if (header === "location") {
    const hop = f.redirectChain[0];
    if (!hop) return undefined;
    return { url, status: hop.status, header: "location", value: f.redirectChain[1]?.url ?? f.finalUrl };
  }
  if (!header) return { url, status: f.status };
  const value = f.headers[header];
  // Header ausente só prova algo nos checks de "falta header" (no-*); nos demais o sinal veio do HTML
  if (value === undefined && !issue.id.startsWith("no-")) return { url, status: f.status };
  return { url, status: f.status, header, ...(value !== undefined && { value }) };
}

/** Endereços pelos quais a página inicial pode aparecer nos problemas (pedido, final, origem). */
export function homeUrlsOf(crawl: CrawlResult): string[] {
  const first = crawl.pages[0];
  return [crawl.startUrl, crawl.origin, ...(first ? [first.url, first.fetch.url, first.fetch.finalUrl] : [])].filter(Boolean);
}

/**
 * Monta o relatório: nota, impacto de cada problema, correção pronta ("Conserta pra mim") e,
 * só quando o usuário informou os números do negócio, a perda estimada em R$.
 * O relatório sai completo; o corte por plano é feito na borda (ver plan-features.ts).
 */
export function buildReport(crawl: CrawlResult, rawIssues: Issue[], business: BusinessInput = {}, lang: Lang = "pt"): AuditReport {
  const pages = crawl.pages.length;
  const htmlPages = crawl.pages.filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300).length;
  const homeUrls = homeUrlsOf(crawl);
  const { score, categories } = scoreReport(rawIssues, pages, { homeUrls });
  const fixCtx = createFixContext(crawl, lang);
  const { perIssue, total } = estimateLoss(rawIssues, pages, business, lang);
  const issues = rawIssues.map((issue) => {
    let fix;
    try {
      fix = buildFix(issue, fixCtx);
    } catch (err) {
      // Um gerador com bug não derruba a auditoria: o problema sai só com a recomendação
      console.error(`[audit] correção de ${issue.id} falhou`, err);
    }
    // Bloqueio (home fora do ar, robots fechando o site) é sempre impacto alto, mesmo em 1 URL
    const impact = isBlocker(issue, homeUrls) ? "high" : computeImpact(issue, pages);
    const loss = perIssue.get(issue);
    const evidence = issue.evidence ?? evidenceFor(issue, crawl);
    return { ...issue, ...(fix && { fix }), impact, ...(loss && { loss }), ...(evidence && { evidence }) };
  }).sort((a, b) => byPriority(a, b, htmlPages));
  return {
    url: crawl.startUrl,
    scannedAt: new Date().toISOString(),
    pagesCrawled: crawl.pages.length,
    coverage: {
      crawled: htmlPages,
      sitemapUrls: new Set(crawl.sitemap.urls).size,
      limit: crawl.maxPages ?? crawl.pages.length,
      failed: crawl.pages.filter((p) => !(p.fetch.status >= 200 && p.fetch.status < 400)).length,
      blockedByRobots: crawl.blockedByRobots.length,
      stopReason:
        crawl.pages.length >= (crawl.maxPages ?? Number.POSITIVE_INFINITY)
          ? "limit"
          : crawl.timedOut
            ? "time"
            : "complete",
      speedSource: crawl.pageSpeed ? (crawl.pageSpeed.field ? "field" : "lab") : "none",
    },
    score,
    categories,
    issues,
    ...(total && { loss: total }),
    checksRun: countChecksRun(crawl),
    engineVersion: ENGINE_VERSION,
    pageSpeed: !!crawl.pageSpeed,
    geo: buildGeo(crawl, lang),
    planAdvice: planAdvice({ issues, loss: total, pagesCrawled: crawl.pages.length }, lang),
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
