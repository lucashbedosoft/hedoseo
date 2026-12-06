import type { AuditDiff, PageChange } from "@/lib/history/diff";
import type { Lang } from "@/lib/lang";
import type { Issue } from "@/lib/report-types";
import { Delta } from "./format";

const COPY = {
  pt: {
    title: "O que mudou desde a última auditoria",
    score: "Nota", newIssues: "Detectados agora", fixed: "Correções confirmadas", open: "Continuam abertos",
    moreAffected: "Afetam mais páginas", unverified: "Correção a confirmar",
    improvedPages: "Páginas com menos problemas", regressedPages: "Páginas com mais problemas",
    scope: (before: number, after: number, common: number) =>
      `${before} páginas lidas antes, ${after} agora e ${common} em ambas as auditorias.`,
    noScope: "Este histórico ainda não permite comparar página por página. A evolução da nota e dos problemas aparece abaixo.",
    partialScope: (common: number) => `A auditoria antiga guardou uma amostra de páginas. A comparação usa as ${common} que também foram lidas na outra auditoria.`,
    emptyScope: "Nenhuma página em comum pôde ser confirmada nos relatórios salvos.",
    checkScope: "As verificações mudaram ou tiveram falhas. A comparação por página ficará disponível após duas auditorias comparáveis.",
    unverifiedHelp: "Esses problemas deixaram de aparecer. Para confirmar a correção, a próxima auditoria precisa verificar as mesmas páginas e os mesmos pontos.",
    empty: "As páginas lidas nas duas auditorias mantiveram a mesma quantidade de problemas nas verificações comparáveis.",
    openList: (n: number) => `Mostrar mais (${n})`,
  },
  en: {
    title: "What changed since the last audit",
    score: "Score", newIssues: "Newly detected", fixed: "Confirmed fixes", open: "Still open",
    moreAffected: "More pages affected", unverified: "Fixes to confirm",
    improvedPages: "Pages with fewer issues", regressedPages: "Pages with more issues",
    scope: (before: number, after: number, common: number) =>
      `${before} pages read before, ${after} now, and ${common} in both audits.`,
    noScope: "This history does not yet support page-by-page comparisons. The score and issue changes are shown below.",
    partialScope: (common: number) => `The older audit saved a sample of pages. The comparison uses the ${common} that were also read in the other audit.`,
    emptyScope: "No pages in common could be confirmed from the saved reports.",
    checkScope: "The checks changed or some failed. Page comparisons will be available after two comparable audits.",
    unverifiedHelp: "These issues no longer appear. To confirm the fixes, the next audit needs to run the same checks on the same pages.",
    empty: "Pages read in both audits had the same issue counts for comparable checks.",
    openList: (n: number) => `Show more (${n})`,
  },
};

const pageLine = (page: PageChange) => {
  // Exibir a URL como texto. Uma URL do relatório nunca vira destino ativo aqui.
  try {
    const url = new URL(page.url);
    return `${url.pathname}${url.search}`;
  } catch {
    return page.url;
  }
};

export function AuditProgress({ comparison, lang }: { comparison: AuditDiff; lang: Lang }) {
  const t = COPY[lang];
  const groups = [
    { title: t.newIssues, tone: "bad", issues: comparison.newIssues },
    { title: t.fixed, tone: "good", issues: comparison.fixedIssues },
    { title: t.unverified, tone: "mid", issues: comparison.unverifiedIssues, note: t.unverifiedHelp },
  ];
  const pageGroups = [
    { title: t.improvedPages, tone: "good", pages: comparison.improvedPages },
    { title: t.regressedPages, tone: "bad", pages: comparison.regressedPages },
  ];
  return (
    <section className="panel diff audit-progress" aria-labelledby="audit-progress-title">
      <h2 id="audit-progress-title" className="r-h2">{t.title}</h2>
      <p className="diff-scope">{comparison.commonPages === null
        ? t.noScope
        : comparison.commonPages === 0
          ? t.emptyScope
          : comparison.partialPageCoverage
            ? t.partialScope(comparison.commonPages)
            : t.scope(comparison.previousPages, comparison.currentPages, comparison.commonPages)}</p>
      {!comparison.comparableChecks && <p className="diff-scope">{t.checkScope}</p>}
      <ul className="diff-stats">
        <li><b>{comparison.previousScore} → {comparison.currentScore} <Delta value={comparison.scoreDelta} /></b><span>{t.score}</span></li>
        <li className="bad"><b>{comparison.newIssues.length}</b><span>{t.newIssues}</span></li>
        <li className="good"><b>{comparison.fixedIssues.length}</b><span>{t.fixed}</span></li>
        <li><b>{comparison.stillOpen}</b><span>{t.open}</span></li>
      </ul>
      <div className="changes">
        {groups.filter((group) => group.issues.length > 0).map((group) => (
          <ProgressList key={group.title} {...group} lang={lang} />
        ))}
        {comparison.worsened.length > 0 && (
          <ProgressList title={t.moreAffected} tone="mid" lang={lang}
            issues={comparison.worsened.map(({ issue, previousCount }) => ({
              ...issue,
              title: `${issue.title} (${previousCount} → ${issue.affectedUrls.length})`,
            }))} />
        )}
      </div>
      <div className="changes">
        {pageGroups.filter((group) => group.pages.length > 0).map((group) => (
          <div className={`panel change ${group.tone}`} key={group.title}>
            <h3>{group.title} <b>{group.pages.length}</b></h3>
            <ul className="diff-pages">
              {group.pages.slice(0, 5).map((page) => (
                <li key={page.url}><span title={page.url}>{pageLine(page)}</span><b>{page.previousCount} → {page.currentCount}</b></li>
              ))}
            </ul>
            {group.pages.length > 5 && <details>
              <summary>{t.openList(group.pages.length - 5)}</summary>
              <ul className="diff-pages">
                {group.pages.slice(5).map((page) => (
                  <li key={page.url}><span title={page.url}>{pageLine(page)}</span><b>{page.previousCount} → {page.currentCount}</b></li>
                ))}
              </ul>
            </details>}
          </div>
        ))}
        {comparison.comparableChecks && !!comparison.commonPages && !pageGroups.some((group) => group.pages.length) &&
          <p className="diff-scope">{t.empty}</p>}
      </div>
    </section>
  );
}

function ProgressList({ title, tone, issues, note, lang }: {
  title: string;
  tone: string;
  issues: Issue[];
  note?: string;
  lang: Lang;
}) {
  return (
    <div className={`panel change ${tone}`}>
      <h3>{title} <b>{issues.length}</b></h3>
      {note && <p className="diff-scope">{note}</p>}
      <ul>{issues.slice(0, 5).map((issue) => <li key={issue.id}>{issue.title}</li>)}</ul>
      {issues.length > 5 && <details>
        <summary>{COPY[lang].openList(issues.length - 5)}</summary>
        <ul>{issues.slice(5).map((issue) => <li key={issue.id}>{issue.title}</li>)}</ul>
      </details>}
    </div>
  );
}
