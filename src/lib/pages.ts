import type { Issue, Severity } from "./report-types";

/** Uma página do site com os problemas que aparecem nela (visão por página, como no Page Explorer). */
export interface PageIssues {
  url: string;
  critical: number;
  warning: number;
  notice: number;
  issues: Pick<Issue, "id" | "title" | "severity">[];
}

const SEV_ORDER: Severity[] = ["critical", "warning", "notice"];
// Arquivos (imagem, CSS, JS, PDF) não são páginas: ficam fora da visão por página
const ASSET = /\.(?:jpe?g|png|gif|webp|avif|svg|ico|css|js|mjs|json|xml|txt|pdf|woff2?|ttf|mp4|webm|zip)(?:[?#]|$)/i;

const hostOf = (url: string): string | null => {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
};

/**
 * Agrupa os problemas por URL afetada, só com páginas do próprio site (links externos quebrados e arquivos saem).
 * Ordem: mais críticos, depois mais importantes, depois mais problemas no total.
 * Quem chama passa só os problemas que contam (sem dicas nem silenciados).
 */
export function issuesByPage(issues: Issue[], siteUrl: string): PageIssues[] {
  const site = hostOf(siteUrl);
  const map = new Map<string, PageIssues>();
  for (const issue of issues) {
    for (const url of new Set(issue.affectedUrls)) {
      if (!site || hostOf(url) !== site || ASSET.test(url)) continue;
      let page = map.get(url);
      if (!page) map.set(url, (page = { url, critical: 0, warning: 0, notice: 0, issues: [] }));
      page[issue.severity]++;
      page.issues.push({ id: issue.id, title: issue.title, severity: issue.severity });
    }
  }
  const total = (p: PageIssues) => p.critical + p.warning + p.notice;
  const pages = [...map.values()];
  for (const p of pages) p.issues.sort((a, b) => SEV_ORDER.indexOf(a.severity) - SEV_ORDER.indexOf(b.severity));
  return pages.sort((a, b) => b.critical - a.critical || b.warning - a.warning || total(b) - total(a) || a.url.localeCompare(b.url));
}
