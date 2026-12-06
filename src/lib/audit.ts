import { ALL_CHECKS, PAGESPEED_CHECK_IDS } from "./checks";
import { ENGINE_VERSION, type Check } from "./checks/types";
import { toIssue } from "./checks/types";
import { crawlSite } from "./crawler/crawler";
import type { CrawlOptions, CrawlResult } from "./crawler/types";
import type { AuditReport, Impact, Issue, IssueEvidence, Severity } from "./report-types";
import { priorityRank } from "./report-meta";
import { buildFix, createFixContext } from "./fixes";
import { buildGeo } from "./geo";
import { buildInternalLinkGraph } from "./link-graph";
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
export async function runChecks(crawl: CrawlResult, checks: Check[] = ALL_CHECKS, lang: Lang = "pt", failed?: Set<string>): Promise<Issue[]> {
  const htmlPages = crawl.pages.filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300);
  const ctx = { crawl, htmlPages, lang };
  const issues: Issue[] = [];
  for (const check of checks) {
    if (!crawl.pageSpeed && PAGESPEED_CHECK_IDS.has(check.id)) continue;
    try {
      const issue = toIssue(check, await check.run(ctx), lang);
      if (issue) issues.push(issue);
    } catch (err) {
      // Um check com bug não derruba a auditoria inteira
      failed?.add(check.id);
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

function htmlSnippetFor(id: string, page: CrawlResult["pages"][number]): string | undefined {
  switch (id) {
    case "missing-title":
    case "title-too-short":
    case "title-too-long":
    case "duplicate-title":
      return page.title ? `<title>${page.title.slice(0, 140)}</title>` : "(sem <title> no HTML)";
    case "missing-meta-description":
    case "meta-description-too-long":
    case "duplicate-meta-description":
      return page.metaDescription
        ? `<meta name="description" content="${page.metaDescription.slice(0, 140)}">`
        : '(sem <meta name="description">)';
    case "missing-h1":
    case "multiple-h1": {
      const h1s = page.headings.filter((h) => h.level === 1);
      return h1s.length ? h1s.slice(0, 3).map((h) => `<h1>${h.text.slice(0, 80)}</h1>`).join(" ") : "(nenhum <h1> encontrado)";
    }
    case "missing-canonical":
    case "canonical-mismatch":
    case "canonical-in-body":
    case "canonical-multiple":
      return page.canonicalRaw
        ? `<link rel="canonical" href="${page.canonicalRaw.slice(0, 140)}">`
        : '(sem <link rel="canonical">)';
    case "missing-viewport":
      return '(sem <meta name="viewport">)';
    case "missing-lang":
      return "<html> (sem atributo lang)";
    case "missing-doctype":
      return page.fetch.body.trim().slice(0, 80) || "(documento sem <!DOCTYPE html>)";
    case "mixed-content":
      return page.mixedContent[0] ? `src="${page.mixedContent[0].slice(0, 140)}"` : undefined;
    case "images-missing-alt": {
      const img = page.images.find((i) => !i.decorative && (i.alt === null || i.alt.trim() === ""));
      return img ? `<img src="${img.src.slice(0, 120)}">` : undefined;
    }
    case "meta-refresh":
      return page.metaRefresh ? `<meta http-equiv="refresh" content="${page.metaRefresh.slice(0, 120)}">` : undefined;
    case "schema-invalid-json":
    case "schema-structure-invalid":
    case "schema-faq-not-visible": {
      const node = page.jsonLd.find((j) => !j.valid) ?? page.jsonLd[0];
      return node ? node.raw.replace(/\s+/g, " ").slice(0, 180) : undefined;
    }
    case "inline-media-bloat":
      return `${page.largeInlineSvgCount ?? 0} SVG(s) (${Math.round((page.largeInlineSvgBytes ?? 0) / 1024)} KB), ${page.base64ImageCount ?? 0} base64 (${Math.round((page.base64ImageBytes ?? 0) / 1024)} KB)`;
    default:
      return undefined;
  }
}

function probeEvidenceFor(id: string, crawl: CrawlResult): IssueEvidence | undefined {
  const p = crawl.probes;
  if (p) {
    if (id === "no-https-redirect" && p.http) {
      return { url: p.http.url, status: p.http.status, snippet: `Final: ${p.http.finalUrl}` };
    }
    if (id === "www-conflict" && p.altHost) {
      return { url: p.altHost.url, status: p.altHost.status, snippet: `Final: ${p.altHost.finalUrl}` };
    }
    if (id === "fake-404" && p.notFound) {
      return { url: p.notFound.url, status: p.notFound.status, snippet: `HTTP ${p.notFound.status} em URL inexistente` };
    }
    if ((id === "llms-txt-missing" || id === "llms-txt-empty") && p.llmsTxt) {
      return { url: p.llmsTxt.url, status: p.llmsTxt.status, snippet: id === "llms-txt-empty" ? "(arquivo vazio)" : `HTTP ${p.llmsTxt.status}` };
    }
    if (id === "llms-txt-broken-links" && p.llmsTxtLinks?.length) {
      const broken = p.llmsTxtLinks.find((l) => l.status >= 400 || l.status === 0 || l.noindex) ?? p.llmsTxtLinks[0];
      return { url: broken.url, status: broken.status, snippet: broken.noindex ? "noindex" : `HTTP ${broken.status}` };
    }
    if ((id === "ssl-expiring" || id === "ssl-invalid" || id === "tls-outdated") && (p.certDaysLeft !== undefined || p.certError || p.tlsVersion)) {
      const parts = [
        p.tlsVersion ? `TLS: ${p.tlsVersion}` : null,
        p.certDaysLeft !== null && p.certDaysLeft !== undefined ? `Expira em ${p.certDaysLeft}d` : null,
        p.certError ? `Erro: ${p.certError}` : null,
      ].filter(Boolean);
      return { url: crawl.origin, status: 200, snippet: parts.join(" · ") };
    }
  }
  if ((id === "robots-missing" || id === "robots-blocks-all" || id === "ai-crawlers-blocked") && crawl.robots) {
    return { url: `${crawl.origin}/robots.txt`, status: crawl.robots.exists ? 200 : 404, snippet: crawl.robots.exists ? "robots.txt" : "(ausente)" };
  }
  if ((id === "sitemap-missing" || id === "sitemap-empty") && crawl.sitemap) {
    return { url: `${crawl.origin}/sitemap.xml`, status: crawl.sitemap.urls.length > 0 ? 200 : 404, snippet: `${crawl.sitemap.urls.length} URLs` };
  }
  return undefined;
}

/**
 * Prova de um problema com a resposta que o crawler já guardou (sem buscar de novo): a primeira URL
 * afetada, o status, o header relevante ou trecho do HTML/probe.
 */
export function evidenceFor(issue: Issue, crawl: CrawlResult): IssueEvidence | undefined {
  const probe = probeEvidenceFor(issue.id, crawl);
  if (probe) return probe;

  const url = issue.affectedUrls[0];
  if (!url) return undefined;
  const page = crawl.pages.find((p) => p.url === url || p.fetch.url === url || p.fetch.finalUrl === url);

  if (!(issue.id in EVIDENCE_HEADER)) {
    if (!page) return undefined;
    const snippet = htmlSnippetFor(issue.id, page);
    return snippet ? { url, status: page.fetch.status, snippet } : undefined;
  }

  const header = EVIDENCE_HEADER[issue.id];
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
  if (value === undefined && !issue.id.startsWith("no-")) {
    const metaSnippet = header === "x-robots-tag" && page.metaRobots ? `<meta name="robots" content="${page.metaRobots.slice(0, 120)}">` : undefined;
    return { url, status: f.status, ...(metaSnippet && { snippet: metaSnippet }) };
  }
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
  const crawledHtml = crawl.pages.filter((p) => p.isHtml && p.fetch.status >= 200 && p.fetch.status < 300);
  const htmlPages = crawledHtml.length;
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
  const linkGraph = buildInternalLinkGraph(crawl);
  return {
    url: crawl.startUrl,
    scannedAt: new Date().toISOString(),
    pagesCrawled: crawl.pages.length,
    auditedHtmlUrls: [...new Set(crawledHtml.map((p) => p.fetch.finalUrl))],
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
    checksTotal: ALL_CHECKS.length,
    engineVersion: ENGINE_VERSION,
    pageSpeed: !!crawl.pageSpeed,
    geo: buildGeo(crawl, lang),
    planAdvice: planAdvice({ issues, loss: total, pagesCrawled: crawl.pages.length }, lang),
    lang,
    ...(linkGraph && { linkGraph }),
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
  const started = Date.now();
  const crawl = await crawlSite(url, { pageSpeedLocale: lang === "en" ? "en" : "pt_BR", ...options });
  const failed = new Set<string>();
  const issues = await runChecks(crawl, ALL_CHECKS, lang, failed);
  const report = buildReport(crawl, issues, business, lang);
  return {
    ...report,
    checksRun: countChecksRun(crawl) - failed.size,
    checksFailed: failed.size,
    durationMs: Date.now() - started,
  };
}
