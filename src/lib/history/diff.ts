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
  previousPages: number;
  currentPages: number;
  comparableChecks: boolean;
  improvedPages: PageChange[];
  regressedPages: PageChange[];
}

/** Compara relatórios salvos do mesmo site, sem novo rastreio. */
export function diffAudits(previous: AuditReport, current: AuditReport, mutedIds: Iterable<string> = []): AuditDiff {
  const ids = [...mutedIds];
  const prev = ids.length ? applyMuted(previous, ids) : previous;
  const curr = ids.length ? applyMuted(current, ids) : current;
  const c = compareAudits(prev, curr);
  const prevIds = new Set(prev.issues.filter((i) => !i.advisory).map((i) => i.id));
  const stillOpen = curr.issues.filter((i) => !i.advisory && prevIds.has(i.id)).length;
  const previousUrls = new Set(prev.auditedHtmlUrls ?? []);
  const currentUrls = new Set(curr.auditedHtmlUrls ?? []);
  const common = new Set([...previousUrls].filter((url) => currentUrls.has(url)));
  const hasPageCoverage = !!prev.auditedHtmlUrls && !!curr.auditedHtmlUrls;
  const comparableChecks =
    prev.engineVersion === curr.engineVersion &&
    (prev.checksFailed ?? 0) === 0 &&
    (curr.checksFailed ?? 0) === 0;
  const sameSpeedSource = prev.pageSpeed === true && curr.pageSpeed === true &&
    prev.coverage?.speedSource === curr.coverage?.speedSource;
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
    commonPages: hasPageCoverage ? common.size : null,
    previousPages: prev.coverage?.crawled ?? prev.pagesCrawled,
    currentPages: curr.coverage?.crawled ?? curr.pagesCrawled,
    comparableChecks,
    improvedPages: changes.filter((page) => page.currentCount < page.previousCount),
    regressedPages: changes.filter((page) => page.currentCount > page.previousCount),
  };
}
