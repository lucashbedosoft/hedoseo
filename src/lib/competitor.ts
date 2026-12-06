import { SiteAccessError } from "./crawler/access-error";
import type { AuditReport, CompetitorCategoryDelta, CompetitorComparison } from "./report-types";

export function buildCompetitorComparison(
  yours: AuditReport,
  theirs: AuditReport,
): CompetitorComparison {
  const count = (r: AuditReport) => {
    let critical = 0;
    let warning = 0;
    let notice = 0;
    for (const i of r.issues) {
      if (i.advisory) continue;
      if (i.severity === "critical") critical += 1;
      else if (i.severity === "warning") warning += 1;
      else notice += 1;
    }
    return { critical, warning, notice };
  };

  const theirCat = new Map(theirs.categories.map((c) => [c.category, c.score]));
  const categories: CompetitorCategoryDelta[] = yours.categories.map((c) => ({
    category: c.category,
    yours: c.score,
    theirs: theirCat.get(c.category) ?? 0,
  }));

  const yourIds = new Map(yours.issues.filter((i) => !i.advisory).map((i) => [i.id, i]));
  const theirIds = new Map(theirs.issues.filter((i) => !i.advisory).map((i) => [i.id, i]));

  const onlyYours = [...yourIds.values()]
    .filter((i) => !theirIds.has(i.id))
    .slice(0, 8)
    .map((i) => ({ id: i.id, severity: i.severity, title: i.title }));

  const onlyTheirs = [...theirIds.values()]
    .filter((i) => !yourIds.has(i.id))
    .slice(0, 8)
    .map((i) => ({ id: i.id, severity: i.severity, title: i.title }));

  let sharedCount = 0;
  for (const id of yourIds.keys()) if (theirIds.has(id)) sharedCount += 1;

  return {
    url: theirs.url,
    scannedAt: theirs.scannedAt,
    score: theirs.score,
    ...(theirs.geo && { geoScore: theirs.geo.score }),
    pagesCrawled: theirs.pagesCrawled,
    totals: count(theirs),
    categories,
    onlyYours,
    onlyTheirs,
    sharedCount,
  };
}

/** A comparação é opcional. Uma falha do site secundário não descarta a auditoria principal. */
export async function completeCompetitorAudit(
  primary: Promise<AuditReport>,
  competitor: Promise<AuditReport>,
): Promise<AuditReport> {
  const [report, comparison] = await Promise.all([
    primary,
    competitor.catch((error: unknown) => {
      console.warn("[audit-competitor] análise indisponível", error instanceof SiteAccessError ? error.code : "internal");
      return null;
    }),
  ]);
  return comparison
    ? { ...report, competitor: buildCompetitorComparison(report, comparison) }
    : { ...report, competitorUnavailable: true };
}
