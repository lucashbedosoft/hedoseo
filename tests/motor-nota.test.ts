/**
 * Etapa 1, frente "nota, impacto e perda": nota v3, impacto alto/médio/baixo, perda em R$ só com os
 * números do usuário, prévia grátis, conselho de plano e textos sem "(s)".
 */
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildReport, runChecks } from "@/lib/audit";
import { crawlSite } from "@/lib/crawler/crawler";
import { buildAlertEmail } from "@/lib/email";
import { toFreePreview } from "@/lib/free-preview";
import { compareAudits } from "@/lib/history/compare";
import { buildLeadEmail, leadSummaryOf } from "@/lib/leads";
import { computeImpact, countByImpact, estimateLoss, IMPACT_THRESHOLDS } from "@/lib/loss";
import { planAdvice } from "@/lib/plan-advice";
import { impactLabel, scoreBand, scoreColor, scoreLabel } from "@/lib/report-meta";
import type { AuditReport, Category, Issue, Severity } from "@/lib/report-types";
import { SCORE_CAPS, scoreReport } from "@/lib/scoring";

const pages = (n: number) => Array.from({ length: n }, (_, k) => `https://a.com/p${k}`);
const mk = (id: string, severity: Severity, urls: string[], extra: Partial<Issue> = {}): Issue => ({
  id,
  category: "onpage" as Category,
  severity,
  title: id,
  description: "d",
  recommendation: "r",
  affectedUrls: urls,
  ...extra,
});
const BIZ = { monthlyVisits: 10_000, conversionRate: 0.02, averageTicketBRL: 100 };

describe("impacto (computeImpact)", () => {
  it("limiares claros sobre a fração do tráfego em risco", () => {
    // noindex (0,9) em 3 de 30 páginas = 9% -> alto
    expect(computeImpact(mk("noindex", "critical", pages(3)), 30)).toBe("high");
    // meta description ausente (0,04) no site todo = 4% -> médio
    expect(computeImpact(mk("meta-description-missing", "warning", pages(30)), 30)).toBe("medium");
    // aviso sem entrada própria (1%) no site todo -> baixo
    expect(computeImpact(mk("algum-aviso", "notice", pages(30)), 30)).toBe("low");
    expect(IMPACT_THRESHOLDS.high).toBeGreaterThan(IMPACT_THRESHOLDS.medium);
  });

  it("itens sem efeito no ranking nunca saem como impacto alto, mesmo no site todo", () => {
    for (const id of ["no-hsts", "no-referrer-policy", "unsafe-target-blank", "viewport-not-responsive", "llms-txt-missing", "a11y-duplicate-ids"]) {
      expect(computeImpact(mk(id, "warning", pages(30)), 30), id).toBe("low");
    }
  });

  it("crítico é sempre impacto alto, para o selo não contradizer o resumo", () => {
    // 404 interno (0,03) em 1 de 30 páginas daria baixo
    expect(computeImpact(mk("broken-internal-links", "critical", pages(1)), 30)).toBe("high");
  });

  it("dica é sempre impacto baixo", () => {
    expect(computeImpact(mk("noindex", "critical", pages(30), { advisory: true }), 30)).toBe("low");
  });

  it("conta por impacto sem contar dicas", () => {
    const list = [
      { impact: "high" as const },
      { impact: "low" as const },
      { impact: "low" as const, advisory: true },
    ];
    expect(countByImpact(list)).toEqual({ high: 1, medium: 0, low: 1 });
  });

  it("rótulos nos dois idiomas", () => {
    expect(impactLabel("high")).toBe("Impacto alto");
    expect(impactLabel("medium", "en")).toBe("Medium impact");
  });
});

describe("perda em R$ só com os números do usuário", () => {
  const issues = [mk("noindex", "critical", pages(3)), mk("title-missing", "critical", pages(1))];

  it("sem os três números não há valor em reais", () => {
    expect(estimateLoss(issues, 30).total).toBeUndefined();
    expect(estimateLoss(issues, 30, { monthlyVisits: 10_000 }).total).toBeUndefined();
    expect(estimateLoss(issues, 30, { monthlyVisits: 10_000, conversionRate: 0.02 }).total).toBeUndefined();
  });

  it("com os números, a frase diz que a conta é com os números do usuário e não fala em média de mercado", () => {
    const total = estimateLoss(issues, 30, BIZ).total!;
    expect(total.headline).toContain("Conta feita com os seus números");
    expect(total.headline).not.toMatch(/médi[oa]s? de mercado|tamanho do site/);
    expect(total.assumptions.provided).toBe(true);
    expect(estimateLoss(issues, 30, BIZ, "en").total!.headline).toContain("Calculated with your numbers");
  });

  it("dica não entra na perda", () => {
    const withTip = [...issues, mk("noindex", "critical", pages(30), { id: "x", advisory: true })];
    expect(estimateLoss(withTip, 30, BIZ).total!.visits).toBe(estimateLoss(issues, 30, BIZ).total!.visits);
  });
});

describe("faixas da nota: rótulo e cor da mesma tabela", () => {
  it("77 é Bom e verde (antes saía Bom em âmbar)", () => {
    expect(scoreBand(77)).toMatchObject({ label: "Bom", tone: "good" });
    expect(scoreColor(77)).toBe(scoreColor(95));
  });
  it("cada faixa concorda entre rótulo e tom", () => {
    expect(scoreBand(95, "en").label).toBe("Excellent");
    expect(scoreBand(60)).toMatchObject({ label: "Precisa melhorar", tone: "mid" });
    expect(scoreBand(SCORE_CAPS.blocker)).toMatchObject({ label: "Crítico", tone: "bad" });
    expect(scoreLabel(74)).toBe("Precisa melhorar");
  });
});

describe("prévia grátis: dicas à parte", () => {
  const report: AuditReport = {
    url: "https://a.com/",
    scannedAt: "2026-12-03T00:00:00.000Z",
    pagesCrawled: 30,
    score: 80,
    categories: [],
    issues: [
      mk("t1", "notice", pages(30), { advisory: true, impact: "low" }),
      mk("a", "critical", pages(2), { impact: "medium" }),
      mk("b", "warning", pages(30), { impact: "high" }),
      mk("c", "notice", pages(1), { impact: "low" }),
      mk("d", "notice", pages(1), { impact: "low" }),
      mk("t2", "warning", pages(5), { advisory: true, impact: "low" }),
    ],
  };
  const p = toFreePreview(report);

  it("os problemas em destaque nunca são dicas", () => {
    // Abre pelo maior impacto: "b" (alto) vem antes de "a" (médio).
    expect(p.topIssues.map((i) => i.id)).toEqual(["b", "a", "c"]);
    expect(p.topIssues[0].impact).toBe("high");
  });
  it("totais e trancados contam só problemas; dicas e impacto vêm à parte", () => {
    expect(p.totals).toEqual({ issues: 4, critical: 1, warning: 1, notice: 2, advisory: 2 });
    expect(p.locked).toEqual({ issues: 1, critical: 0, warning: 0, notice: 1 });
    expect(p.impact).toEqual({ high: 1, medium: 1, low: 2 });
    expect(p.otherIssues.filter((i) => i.advisory).map((i) => i.title)).toEqual(["t1", "t2"]);
    expect(p.loss).toBeUndefined();
  });
  it("o e-mail do lead não fala em média de mercado e traz o impacto, sem dicas na lista", () => {
    const s = leadSummaryOf(p);
    expect(s.issues.map((i) => i.title)).not.toContain("t1");
    const mail = buildLeadEmail(s, "https://hedoseo.com.br");
    expect(mail.text).toContain("4 problemas encontrados");
    expect(mail.text).toContain("Impacto no tráfego: 1 alto · 1 médio · 2 baixo.");
    expect(mail.text).not.toMatch(/mercado|\(s\)/);
    const one = buildLeadEmail({ ...s, totals: { ...s.totals, issues: 1 } }, "https://hedoseo.com.br");
    expect(one.text).toContain("1 problema encontrado");
  });
});

describe("conselho de plano sem R$ e sem \"(s)\"", () => {
  const fix = { howTo: "", items: [], moreItems: 0, prompts: [] };
  it("recomenda com impacto alto (crítico é alto), no singular certo", () => {
    const a = planAdvice({ issues: [mk("a", "critical", pages(1), { fix })] });
    expect(a.recommendPro).toBe(true);
    expect(a.headline).toContain("1 problema de impacto alto no tráfego");
    expect(a.headline).toContain("código para colar e prompt para IA em cada um, em 1 página");
    expect(a.headline).not.toMatch(/\(s\)|R\$\s?\d+ a/);
  });
  it("impacto alto conta como motivo", () => {
    const a = planAdvice({ issues: [mk("b", "notice", pages(30), { fix, impact: "high" })] });
    expect(a.recommendPro).toBe(true);
    expect(a.reasons).toContain("1 problema de impacto alto no tráfego");
  });
  it("honesto: com pouco a fazer, o Grátis basta; dica não conta", () => {
    const issues = [
      mk("a", "warning", pages(1), { fix, impact: "medium" }),
      mk("b", "warning", pages(1), { fix, impact: "low" }),
      ...["t1", "t2", "t3"].map((id) => mk(id, "warning", pages(30), { fix, impact: "low", advisory: true })),
    ];
    const a = planAdvice({ issues });
    expect(a.recommendPro).toBe(false);
    expect(a.headline).toContain("é só 1 problema importante");
  });
  it("a contagem do conselho é a mesma do cartão de impacto", () => {
    const issues = [
      ...Array.from({ length: 8 }, (_, k) => mk(`w${k}`, "warning", pages(10), { fix, impact: "medium" as const })),
      mk("n", "notice", pages(10), { fix, impact: "medium" }), // melhoria de impacto médio também está no cartão
      mk("l", "warning", pages(10), { fix, impact: "low" }),
    ];
    const card = toFreePreview({ url: "https://a.com/", scannedAt: "", pagesCrawled: 30, score: 70, categories: [], issues }).impact!;
    const a = planAdvice({ issues, pagesCrawled: 30 });
    expect(card.medium).toBe(9);
    expect(a.reasons).toContain("9 problemas de impacto médio");
    expect(a.recommendPro).toBe(true);
  });
  it("site de 1 página não ouve que o plano pago compensa", () => {
    const issues = Array.from({ length: 9 }, (_, k) => mk(`w${k}`, "warning", pages(1), { fix, impact: "medium" as const }));
    const a = planAdvice({ issues, pagesCrawled: 1 });
    expect(a.recommendPro).toBe(false);
    expect(a.headline).not.toContain("compensa");
    expect(a.headline).toContain("com 1 página analisada, corrigir à mão é rápido");
    expect(planAdvice({ issues, pagesCrawled: 1 }, "en").headline).toContain("with 1 page analyzed, fixing by hand is quick");
    // a partir de 3 páginas, o mesmo resultado recomenda
    expect(planAdvice({ issues, pagesCrawled: 3 }).recommendPro).toBe(true);
  });
});

describe("e-mail de alerta e histórico", () => {
  const base: AuditReport = { url: "https://a.com/", scannedAt: "", pagesCrawled: 30, score: 90, categories: [], issues: [], engineVersion: 3 };
  it("plurais certos no e-mail", () => {
    const c = compareAudits(base, {
      ...base,
      score: 80,
      issues: [mk("broken-internal-links", "critical", pages(1)), mk("page-5xx", "critical", pages(2))],
    });
    const e = buildAlertEmail({ siteUrl: "https://a.com/", comparison: c, historyUrl: "https://h" });
    expect(e.subject).toBe("a.com: 2 problemas críticos novos");
    expect(e.text).toContain("(1 página)");
    expect(e.text).toContain("(2 páginas)");
    expect(e.text).not.toContain("(s)");
  });
  it("dica nova não vira 'problema novo', e problema que virou dica não conta como resolvido", () => {
    const prev = { ...base, issues: [mk("llms-txt-missing", "notice", ["https://a.com"])] };
    const curr = { ...base, issues: [mk("llms-txt-missing", "notice", ["https://a.com"], { advisory: true }), mk("x-tip", "warning", pages(3), { advisory: true })] };
    const c = compareAudits(prev, curr);
    expect(c.newIssues).toHaveLength(0);
    expect(c.resolvedIssues).toHaveLength(0);
  });
});

/** Site local mínimo: home e duas páginas; a home pode vir com noindex para testar o bloqueio. */
function startSite(homeNoindex = false): Promise<{ base: string; close: () => void }> {
  return new Promise((resolve) => {
    const html = (title: string, links: string, head = "") =>
      `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${title} | Loja de teste</title><meta name="viewport" content="width=device-width, initial-scale=1">${head}</head><body><main><h1>${title}</h1><p>${"Texto de exemplo da página. ".repeat(40)}</p>${links}</main></body></html>`;
    const server: Server = createServer((req, res) => {
      const path = (req.url ?? "/").split("?")[0];
      if (path === "/robots.txt") return res.writeHead(200, { "content-type": "text/plain" }).end("User-agent: *\nAllow: /\n");
      if (path === "/")
        return res
          .writeHead(200, { "content-type": "text/html" })
          .end(html("Início", '<a href="/a">A</a> <a href="/b">B</a>', homeNoindex ? '<meta name="robots" content="noindex">' : ""));
      if (path === "/a" || path === "/b") return res.writeHead(200, { "content-type": "text/html" }).end(html(`Página ${path}`, '<a href="/">Início</a>'));
      res.writeHead(404, { "content-type": "text/html" }).end("nada");
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      resolve({ base: `http://127.0.0.1:${port}`, close: () => server.close() });
    });
  });
}

describe("relatório montado (buildReport)", () => {
  let ok: Awaited<ReturnType<typeof startSite>>;
  let down: Awaited<ReturnType<typeof startSite>>;
  beforeAll(async () => {
    ok = await startSite();
    down = await startSite(true);
  });
  afterAll(() => {
    ok.close();
    down.close();
  });

  it("impacto sempre preenchido, sem R$ sem os números, dicas no fim e sem tirar ponto", async () => {
    const crawl = await crawlSite(ok.base, { allowPrivateHosts: true, timeoutMs: 3000, pageSpeed: false });
    const urls = crawl.pages.map((p) => p.url);
    const raw = [mk("x-tip", "warning", urls, { advisory: true }), mk("meta-description-missing", "warning", urls)];
    const report = buildReport(crawl, raw);
    expect(report.loss).toBeUndefined();
    expect(report.issues.every((i) => i.impact && i.loss === undefined)).toBe(true);
    expect(report.issues.at(-1)!.id).toBe("x-tip");
    const withoutTip = buildReport(crawl, raw.slice(1));
    expect(report.score).toBe(withoutTip.score);
    // com os números do usuário a perda aparece
    expect(buildReport(crawl, raw, BIZ).loss?.assumptions.provided).toBe(true);
  });

  it("home com noindex é bloqueio: nota no máximo 39 e impacto alto", async () => {
    const crawl = await crawlSite(down.base, { allowPrivateHosts: true, timeoutMs: 3000, pageSpeed: false });
    const report = buildReport(crawl, await runChecks(crawl));
    const err = report.issues.find((i) => i.id === "noindex");
    expect(err).toBeDefined();
    expect(err!.impact).toBe("high");
    expect(report.score).toBeLessThanOrEqual(SCORE_CAPS.blocker);
  });

  it("home fora do ar (5xx) também é bloqueio quando aparece no relatório", async () => {
    // o crawler hoje recusa auditar com a home em 5xx; se um dia ela chegar ao relatório, a nota cai
    const crawl = await crawlSite(ok.base, { allowPrivateHosts: true, timeoutMs: 3000, pageSpeed: false });
    const report = buildReport(crawl, [mk("page-5xx", "critical", [crawl.startUrl], { category: "crawlability" })]);
    expect(report.score).toBeLessThanOrEqual(SCORE_CAPS.blocker);
    expect(report.issues[0].impact).toBe("high");
  });

  it("a mesma auditoria dá sempre a mesma nota", async () => {
    const crawl = await crawlSite(ok.base, { allowPrivateHosts: true, timeoutMs: 3000, pageSpeed: false });
    const issues = await runChecks(crawl);
    expect(buildReport(crawl, issues).score).toBe(buildReport(crawl, [...issues].reverse()).score);
    expect(scoreReport(issues, crawl.pages.length).score).toBe(buildReport(crawl, issues).score);
  });
});
