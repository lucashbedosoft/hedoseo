import { describe, expect, it } from "vitest";
import { csvField, issuesToCsv, reportToMarkdown } from "@/lib/export-report";
import { mockReport } from "@/lib/mock-report";

const MOCK_REPORT = mockReport("https://exemplo.com.br");

describe("export-report", () => {
  it("Markdown tem nota, áreas e problemas numerados", () => {
    const md = reportToMarkdown(MOCK_REPORT, "pt");
    expect(md).toContain(`# Auditoria de SEO: ${MOCK_REPORT.url}`);
    expect(md).toContain(`Nota ${MOCK_REPORT.score}/100`);
    expect(md).toContain("## Notas por área");
    expect(md).toMatch(/### 1\. /);
  });

  it("Markdown em inglês usa rótulos em inglês", () => {
    const md = reportToMarkdown(MOCK_REPORT, "en");
    expect(md).toContain("# SEO audit:");
    expect(md).toContain("## Scores by area");
  });

  it("Markdown nunca inclui código de correção bloqueada pelo plano", () => {
    const locked = { ...MOCK_REPORT, issues: MOCK_REPORT.issues.map((i) => ({ ...i, fix: i.fix && { ...i.fix, locked: true } })) };
    expect(reportToMarkdown(locked, "pt")).not.toContain("```");
  });

  it("CSV começa com BOM, tem uma linha por item e escapa aspas", () => {
    const csv = issuesToCsv(MOCK_REPORT, "pt");
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.trim().split("\r\n")).toHaveLength(MOCK_REPORT.issues.length + 1);
    expect(csvField('diz "oi"')).toBe('"diz ""oi"""');
  });

  it("CSV neutraliza fórmulas do Excel", () => {
    expect(csvField("=SOMA(A1)")).toBe(`"'=SOMA(A1)"`);
    expect(csvField("+55")).toBe(`"'+55"`);
    expect(csvField("normal")).toBe('"normal"');
  });
});
