import { describe, expect, it } from "vitest";
import { toFreePreview } from "@/lib/free-preview";
import { createRateLimiter } from "@/lib/rate-limit";
import type { AuditReport, Issue, Severity } from "@/lib/report-types";

const issue = (id: string, severity: Severity, urls: string[]): Issue => ({
  id, severity, category: "onpage", title: id, description: "d", recommendation: "r", affectedUrls: urls,
});

const report: AuditReport = {
  url: "https://ex.com/",
  scannedAt: "2026-12-01T00:00:00.000Z",
  pagesCrawled: 4,
  score: 71,
  categories: [{ category: "onpage", score: 60 }],
  issues: [
    issue("a", "critical", ["https://ex.com/1", "https://ex.com/2"]),
    issue("b", "critical", ["https://ex.com/3"]),
    issue("c", "warning", []),
    issue("d", "warning", ["https://ex.com/4"]),
    issue("e", "notice", ["https://ex.com/5"]),
  ],
};

describe("prévia grátis", () => {
  const p = toFreePreview(report);

  it("mostra só os 3 primeiros problemas, sem a lista de URLs", () => {
    expect(p.topIssues.map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(p.topIssues[0]).toMatchObject({ affectedCount: 2, exampleUrl: "https://ex.com/1" });
    expect(p.topIssues[2].exampleUrl).toBeNull();
    expect(JSON.stringify(p)).not.toContain("https://ex.com/2");
    expect(JSON.stringify(p)).not.toContain('"id":"d"');
  });

  it("conta o total e o que ficou bloqueado por gravidade", () => {
    expect(p.totals).toEqual({ issues: 5, critical: 2, warning: 2, notice: 1, advisory: 0 });
    expect(p.locked).toEqual({ issues: 2, critical: 0, warning: 1, notice: 1 });
    expect(p.score).toBe(71);
  });

  it("lista o nome e a gravidade dos demais problemas, sem descrição nem URLs", () => {
    expect(p.otherIssues).toEqual([
      { severity: "warning", category: "onpage", title: "d" },
      { severity: "notice", category: "onpage", title: "e" },
    ]);
    expect(JSON.stringify(p)).not.toContain("https://ex.com/4");
  });

  it("leva a perda estimada em R$ quando o relatório tem", () => {
    expect(p.loss).toBeUndefined();
    const loss = { visits: 10, minBRL: 100, maxBRL: 300, headline: "h", assumptions: { monthlyVisits: 1, conversionRate: 0, averageTicketBRL: 0, provided: false } };
    expect(toFreePreview({ ...report, loss }).loss).toEqual({ minBRL: 100, maxBRL: 300, headline: "h" });
  });
});

describe("rate limit", () => {
  it("bloqueia depois do limite e libera na janela seguinte", () => {
    const check = createRateLimiter({ limit: 2, windowMs: 1000 });
    expect(check("ip", 0).allowed).toBe(true);
    expect(check("ip", 10).allowed).toBe(true);
    expect(check("ip", 20)).toEqual({ allowed: false, retryAfterSec: 1 });
    expect(check("outro", 20).allowed).toBe(true);
    expect(check("ip", 1000).allowed).toBe(true);
  });
});
