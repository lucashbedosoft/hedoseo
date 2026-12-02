import { describe, expect, it } from "vitest";
import { buildLeadEmail, leadSecret, leadSummaryOf, LEAD_TOKEN_MAX_AGE_MS, signLeadSummary, verifyLeadToken } from "@/lib/leads";
import type { FreeAuditPreview } from "@/lib/report-types";

const preview = {
  url: "https://loja.com.br/",
  scannedAt: "2026-12-02T00:00:00Z",
  pagesCrawled: 10,
  score: 62,
  categories: [],
  totals: { issues: 3, critical: 1, warning: 1, notice: 1 },
  topIssues: [{ id: "noindex", severity: "critical", category: "indexability", title: "Páginas <noindex>", description: "", recommendation: "", affectedCount: 2 }],
  otherIssues: [{ severity: "notice", category: "onpage", title: "Títulos curtos" }],
  loss: { minBRL: 100, maxBRL: 300, headline: "" },
  locked: { issues: 0, critical: 0, warning: 0, notice: 0 },
} as unknown as FreeAuditPreview;

const secret = "hedoseo-lead:teste";

describe("resumo assinado da auditoria grátis", () => {
  it("volta igual quando a assinatura confere", () => {
    const s = leadSummaryOf(preview, 1_000);
    expect(verifyLeadToken(signLeadSummary(s, secret), secret, 2_000)).toEqual(s);
    expect(s.issues.map((i) => i.title)).toEqual(["Páginas <noindex>", "Títulos curtos"]);
  });

  it("recusa resumo adulterado, chave errada, token quebrado e resumo vencido", () => {
    const s = leadSummaryOf(preview, 1_000);
    const t = signLeadSummary(s, secret);
    const forged = Buffer.from(JSON.stringify({ ...s, score: 100 })).toString("base64url") + "." + t.split(".")[1];
    expect(verifyLeadToken(forged, secret, 2_000)).toBeNull();
    expect(verifyLeadToken(t, "outra", 2_000)).toBeNull();
    expect(verifyLeadToken("lixo", secret, 2_000)).toBeNull();
    expect(verifyLeadToken(t, null, 2_000)).toBeNull();
    expect(verifyLeadToken(t, secret, 1_000 + LEAD_TOKEN_MAX_AGE_MS + 1)).toBeNull();
  });

  it("sem segredo configurado não assina nada", () => {
    expect(leadSecret({})).toBeNull();
    expect(leadSecret({ IP_HASH_SALT: "x" })).toBe("hedoseo-lead:x");
    expect(leadSecret({ LEAD_TOKEN_SECRET: "y", IP_HASH_SALT: "x" })).toBe("hedoseo-lead:y");
  });
});

describe("e-mail do relatório", () => {
  it("traz nota, perda, problemas escapados e link de cadastro", () => {
    const m = buildLeadEmail(leadSummaryOf(preview), "https://hedoseo.com.br");
    expect(m.subject).toBe("loja.com.br: nota de SEO 62/100 e o que corrigir primeiro");
    expect(m.text).toContain("entre R$ 100 e R$ 300 por mês");
    expect(m.text).toContain("- [Crítico] Páginas <noindex>");
    expect(m.html).toContain("Páginas &lt;noindex&gt;");
    expect(m.html).not.toContain("<noindex>");
    expect(m.text).toContain("https://hedoseo.com.br/entrar?modo=criar");
  });

  it("sai em inglês quando a auditoria foi em inglês", () => {
    const m = buildLeadEmail({ ...leadSummaryOf(preview), lang: "en" }, "https://hedoseo.com.br");
    expect(m.subject).toBe("loja.com.br: SEO score 62/100 and what to fix first");
    expect(m.text).toContain("/en/login?mode=signup");
    expect(m.text).toContain("[Critical]");
  });
});
