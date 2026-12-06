import { PAGESPEED_CHECK_IDS } from "../checks";
import { applyMuted } from "../muted";
import { issuesByPage } from "../pages";
import type { AuditReport, Issue } from "../report-types";
import { compareAudits } from "./compare";

/** Diferença no número de problemas encontrados em uma página lida nas duas auditorias. */
export interface PageChange {
  url: string;
  previousCount: number;
  currentCount: number;
}

export interface AuditDiff {
  previousScore: number;
  currentScore: number;
  scoreDelta: number;
  newIssues: Issue[];
  fixedIssues: Issue[];
  unverifiedIssues: Issue[];
  worsened: { issue: Issue; previousCount: number }[];
  stillOpen: number;
  commonPages: number | null;
  partialPageCoverage: boolean;
  previousPages: number;
  currentPages: number;
  comparableChecks: boolean;
  improvedPages: PageChange[];
  regressedPages: PageChange[];
}

function pageCoverage(report: AuditReport): { urls: Set<string>; partial: boolean } | null {
  if (report.auditedHtmlUrls) return { urls: new Set(report.auditedHtmlUrls), partial: false };

  // O grafo antigo já guardava o endereço final das páginas HTML que responderam
  // com sucesso. Ele pode mostrar só uma amostra, portanto só seus nós provam leitura.
  const graph = report.linkGraph;
  if (!graph?.nodes.length) return null;
  return {
    urls: new Set(graph.nodes.map((node) => node.url)),
    partial: graph.nodes.length < graph.totalPages,
  };
}

/** Compara relatórios salvos do mesmo site, sem novo rastreio. */
export function diffAudits(previous: AuditReport, current: AuditReport, mutedIds: Iterable<string> = []): AuditDiff {
  const ids = [...mutedIds];
  const prev = ids.length ? applyMuted(previous, ids) : previous;
  const curr = ids.length ? applyMuted(current, ids) : current;
  const c = compareAudits(prev, curr);
  const prevIds = new Set(prev.issues.filter((i) => !i.advisory).map((i) => i.id));
  const stillOpen = curr.issues.filter((i) => !i.advisory && prevIds.has(i.id)).length;
  const previousCoverage = pageCoverage(prev);
  const currentCoverage = pageCoverage(curr);
  const common = new Set(previousCoverage && currentCoverage
    ? [...previousCoverage.urls].filter((url) => currentCoverage.urls.has(url))
    : []);
  const comparableChecks =
    prev.engineVersion === curr.engineVersion &&
    (prev.checksFailed ?? 0) === 0 &&
    (curr.checksFailed ?? 0) === 0;
  const previousSpeedSource = prev.coverage?.speedSource;
  const sameSpeedSource = prev.pageSpeed === true && curr.pageSpeed === true &&
    (previousSpeedSource === "field" || previousSpeedSource === "lab") &&
    previousSpeedSource === curr.coverage?.speedSource;
  const comparableIssue = (issue: Issue) => !PAGESPEED_CHECK_IDS.has(issue.id) || sameSpeedSource;
  const confirmed = (issue: Issue) => comparableChecks && comparableIssue(issue) &&
    issue.affectedUrls.length > 0 && issue.affectedUrls.every((url) => common.has(url));

  const pageCounts = (report: AuditReport) => new Map(
    issuesByPage(report.issues.filter((i) => !i.advisory && comparableIssue(i)), report.url)
      .map((page) => [page.url, page.issues.length])
  );
  const changes: PageChange[] = [];
  if (comparableChecks && common.size > 0) {
    const before = pageCounts(prev);
    const after = pageCounts(curr);
    for (const url of common) {
      const previousCount = before.get(url) ?? 0;
      const currentCount = after.get(url) ?? 0;
      if (previousCount !== currentCount) changes.push({ url, previousCount, currentCount });
    }
    changes.sort((a, b) =>
      Math.abs(b.currentCount - b.previousCount) - Math.abs(a.currentCount - a.previousCount) ||
      a.url.localeCompare(b.url)
    );
  }
  return {
    previousScore: c.previousScore,
    currentScore: c.currentScore,
    scoreDelta: c.scoreDelta,
    newIssues: c.newIssues,
    fixedIssues: c.resolvedIssues.filter(confirmed),
    unverifiedIssues: c.resolvedIssues.filter((issue) => !confirmed(issue)),
    worsened: c.worsenedIssues,
    stillOpen,
    commonPages: previousCoverage && currentCoverage ? common.size : null,
    partialPageCoverage: Boolean(previousCoverage?.partial || currentCoverage?.partial),
    previousPages: prev.coverage?.crawled ?? prev.pagesCrawled,
    currentPages: curr.coverage?.crawled ?? curr.pagesCrawled,
    comparableChecks,
    improvedPages: changes.filter((page) => page.currentCount < page.previousCount),
    regressedPages: changes.filter((page) => page.currentCount > page.previousCount),
  };
}
