import { categoryLabel, impactLabel, severityLabel } from "../report-meta";
import { computeImpact } from "../loss";
import type { Lang } from "../lang";
import type { AuditReport } from "../report-types";
import { issuesByPage } from "../pages";

/** Marca de ordem de bytes UTF-8: o Excel só lê os acentos certo com ela. */
export const CSV_BOM = "﻿";

const HEADER = {
  pt: ["id_do_check", "titulo", "gravidade", "impacto", "categoria", "url", "recomendacao"],
  en: ["check_id", "title", "severity", "impact", "category", "url", "recommendation"],
} as const;

const PAGE_HEADER = {
  pt: ["url", "criticos", "atencao", "observacoes", "total", "problemas"],
  en: ["url", "critical", "warning", "notice", "total", "issues"],
} as const;

/** Uma célula: aspas dobradas e entre aspas quando há vírgula, aspas ou quebra de linha. */
export function csvCell(value: string): string {
  // Planilhas executam texto que começa com = + - @ como fórmula: um apóstrofo desarma
  let v = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(v)) v = `"${v.replace(/"/g, '""')}"`;
  return v;
}

/**
 * CSV com uma linha por problema × URL afetada (problema sem URL gera uma linha com a URL vazia).
 * Usa os problemas do relatório como vieram: quem chama já tirou os silenciados.
 */
export function reportToCsv(report: AuditReport, lang: Lang = "pt"): string {
  const rows: string[][] = [[...HEADER[lang]]];
  for (const i of report.issues) {
    const impact = i.impact ?? computeImpact(i, report.pagesCrawled);
    const base = [i.id, i.title, severityLabel(i.severity, lang), impactLabel(impact, lang), categoryLabel(i.category, lang)];
    const urls = i.affectedUrls.length ? i.affectedUrls : [""];
    for (const url of urls) rows.push([...base, url, i.recommendation]);
  }
  return CSV_BOM + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/**
 * CSV com uma linha por página do site e os problemas que aparecem nela, das piores para as melhores.
 * Dicas não entram (não contam na nota); links externos e arquivos ficam fora (ver issuesByPage).
 */
export function pagesToCsv(report: AuditReport, lang: Lang = "pt"): string {
  const rows: string[][] = [[...PAGE_HEADER[lang]]];
  for (const p of issuesByPage(report.issues.filter((i) => !i.advisory), report.url)) {
    rows.push([p.url, String(p.critical), String(p.warning), String(p.notice), String(p.issues.length), p.issues.map((i) => i.title).join(" | ")]);
  }
  return CSV_BOM + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
