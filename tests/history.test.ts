import { describe, expect, it } from "vitest";
import { buildAlertEmail } from "@/lib/email";
import { compareAudits, countBySeverity, shouldAlert } from "@/lib/history/compare";
import { siteKey } from "@/lib/history/save";
import type { AuditReport, Issue } from "@/lib/report-types";

const issue = (id: string, severity: Issue["severity"], n = 1): Issue => ({
  id,
  category: "onpage",
  severity,
  title: `Problema ${id}`,
  description: "",
  recommendation: "",
  affectedUrls: Array.from({ length: n }, (_, i) => `https://a.com/${i}`),
});

const report = (score: number, issues: Issue[]): AuditReport => ({
  url: "https://a.com/",
  scannedAt: "2026-12-01T00:00:00.000Z",
  pagesCrawled: 10,
  score,
  categories: [],
  issues,
});

describe("compareAudits", () => {
  const prev = report(80, [issue("title-missing", "warning", 2), issue("no-hsts", "notice"), issue("h1", "warning", 3)]);
  const curr = report(72, [issue("title-missing", "warning", 5), issue("broken-links", "critical"), issue("h1", "warning", 1)]);
  const c = compareAudits(prev, curr);

  it("separa novos, resolvidos e pioraram", () => {
    expect(c.scoreDelta).toBe(-8);
    expect(c.newIssues.map((i) => i.id)).toEqual(["broken-links"]);
    expect(c.resolvedIssues.map((i) => i.id)).toEqual(["no-hsts"]);
    expect(c.worsenedIssues).toEqual([{ issue: curr.issues[0], previousCount: 2 }]);
  });

  it("check aposentado não aparece como resolvido", () => {
    const c2 = compareAudits(report(80, [issue("low-text-ratio", "notice"), issue("no-hsts", "notice")]), report(80, []));
    expect(c2.resolvedIssues.map((i) => i.id)).toEqual(["no-hsts"]);
  });

  it("alerta quando a nota cai 5+ ou surge crítico novo", () => {
    expect(shouldAlert(c)).toBe(true);
    expect(shouldAlert(compareAudits(report(80, []), report(76, [issue("x", "warning")])))).toBe(false);
    expect(shouldAlert(compareAudits(report(80, []), report(75, [])))).toBe(true);
    expect(shouldAlert(compareAudits(report(80, []), report(80, [issue("x", "critical")])))).toBe(true);
    // Crítico que já existia não dispara de novo
    expect(shouldAlert(compareAudits(report(60, [issue("x", "critical")]), report(60, [issue("x", "critical", 2)])))).toBe(false);
  });

  it("conta por severidade", () => {
    expect(countBySeverity(curr.issues)).toEqual({ critical: 1, warning: 2, notice: 0 });
  });
});

describe("e-mail de alerta", () => {
  it("assunto destaca crítico novo e escapa HTML", () => {
    const c = compareAudits(report(80, []), report(70, [{ ...issue("x", "critical"), title: "<script>" }]));
    const e = buildAlertEmail({ siteUrl: "https://a.com/", comparison: c, historyUrl: "https://app/painel/sites/1" });
    expect(e.subject).toBe("a.com: 1 problema crítico novo");
    expect(e.html).toContain("&lt;script&gt;");
    expect(e.html).not.toContain("<script>");
    expect(e.text).toContain("Nota: 80 → 70 (-10)");
  });
  it("assunto fala da nota quando não há crítico novo", () => {
    const c = compareAudits(report(80, []), report(70, []));
    expect(buildAlertEmail({ siteUrl: "https://a.com/", comparison: c, historyUrl: "x" }).subject).toBe(
      "a.com: nota de SEO caiu para 70 (-10)",
    );
  });
});

describe("siteKey", () => {
  it("normaliza para a origem", () => {
    expect(siteKey("Exemplo.com.br/blog?x=1")).toBe("https://exemplo.com.br/");
    expect(siteKey("http://exemplo.com.br")).toBe("http://exemplo.com.br/");
  });
});
