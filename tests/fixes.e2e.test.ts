import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildReport, runChecks } from "@/lib/audit";
import { crawlSite } from "@/lib/crawler/crawler";
import { FIXABLE_CHECK_IDS } from "@/lib/fixes";
import { estimateLoss } from "@/lib/loss";
import { applyFixAccess, FREE_UNLOCKED_FIXES } from "@/lib/plan-features";
import type { AuditReport } from "@/lib/report-types";
import { ALL_CHECKS } from "@/lib/checks";
import { RETIRED_CONTENT_CHECKS } from "@/lib/checks/content";
import { startFixtureServer } from "./fixture-server";

let server: Awaited<ReturnType<typeof startFixtureServer>>;
let report: AuditReport;

beforeAll(async () => {
  server = await startFixtureServer();
  const crawl = await crawlSite(server.base, { allowPrivateHosts: true, timeoutMs: 3000 });
  report = buildReport(crawl, await runChecks(crawl));
});
afterAll(() => server.close());

const issue = (id: string) => report.issues.find((i) => i.id === id)!;

describe("Conserta pra mim", () => {
  it("só registra correções para checks que existem", () => {
    const ids = new Set(ALL_CHECKS.map((c) => c.id));
    // checks retirados na etapa 1: a frente das correções apaga os geradores deles
    const retired = new Set(RETIRED_CONTENT_CHECKS);
    expect(FIXABLE_CHECK_IDS.filter((id) => !ids.has(id) && !retired.has(id))).toEqual([]);
  });

  it("título duplicado: sugere títulos diferentes, com a marca e até 60 caracteres", () => {
    const fix = issue("title-duplicate").fix!;
    const codes = fix.items.map((i) => i.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) {
      expect(c).toMatch(/^<title>.+<\/title>$/);
      expect(c.replace(/<\/?title>/g, "").length).toBeLessThanOrEqual(60);
    }
  });

  it("descrição ausente: gera meta description com tamanho certo para a página /sobre", () => {
    const item = issue("meta-description-missing").fix!.items.find((i) => i.url === `${server.base}/sobre`)!;
    const content = item.code.match(/content="([^"]+)"/)![1];
    expect(content.length).toBeGreaterThanOrEqual(70);
    expect(content.length).toBeLessThanOrEqual(160);
  });

  it("sitemap ausente: gera sitemap só com páginas indexáveis", () => {
    const xml = issue("sitemap-missing").fix!.items[0].code;
    expect(xml).toContain(`<loc>${server.base}/sobre</loc>`);
    expect(xml).not.toContain("/produtos"); // noindex
  });

  it("página 404 sem página parecida: deixa o 404 em vez de mandar tudo para a inicial (o Google trata como soft 404)", () => {
    const item = issue("page-4xx").fix!.items[0];
    expect(item.kind).toBe("text");
    expect(item.code).toMatch(/^Deixe \/nao-existe responder 404/);
  });

  it("cadeia de redirecionamento: 301 direto para o destino final", () => {
    expect(issue("redirect-chain").fix!.items[0].code).toBe(`Redirect 301 /antigo ${server.base}/sobre`);
  });

  it("imagem sem alt: devolve a tag com alt preenchido", () => {
    expect(issue("img-missing-alt").fix!.items[0].code).toMatch(/^<img src=".*\/a.png" alt=".+">$/);
  });

  it("H1 duplicado: manda trocar o segundo H1 por H2", () => {
    expect(issue("h1-multiple").fix!.items.map((i) => i.code)).toEqual(["<h2>B</h2>"]);
  });
});

describe("prompts para IA", () => {
  it("levam a URL, o código atual e a correção esperada", () => {
    const prompts = issue("title-duplicate").fix!.prompts;
    const code = prompts.find((p) => p.target === "code-editor")!.prompt;
    expect(code).toContain(`${server.base}/ofertas`);
    expect(code).toContain("Hoje:");
    expect(code).toContain("<title>Loja Exemplo — Tênis e roupas esportivas</title>");
    expect(code).toContain("Deve ficar:");
  });

  it("oferecem um prompt por destino conforme o tipo de problema", () => {
    const targets = (id: string) => issue(id).fix!.prompts.map((p) => p.target);
    expect(targets("title-duplicate")).toEqual(["code-editor", "chat", "content"]);
    expect(targets("redirect-chain")).toEqual(["code-editor", "chat", "server"]);
    expect(targets("noindex")).toEqual(["code-editor", "chat"]);
  });

  it("o prompt de robots mostra o robots.txt atual", () => {
    const p = issue("robots-no-sitemap").fix!.prompts[0].prompt;
    expect(p).toContain("Disallow: /privado/");
  });
});

describe("perda em R$", () => {
  it("sem os números do usuário, não há R$: cada problema sai com o impacto", () => {
    // decisão do dono (opção A): nada de visitas estimadas pelo tamanho do site nem médias de mercado
    expect(report.loss).toBeUndefined();
    expect(report.issues.every((i) => i.loss === undefined)).toBe(true);
    expect(report.issues.every((i) => ["high", "medium", "low"].includes(i.impact!))).toBe(true);
  });

  it("usa os números do negócio quando informados", () => {
    const base = { id: "noindex", category: "indexability" as const, severity: "critical" as const, title: "", description: "", recommendation: "" };
    const total = estimateLoss([{ ...base, affectedUrls: ["a", "b"] }], 10, { monthlyVisits: 10_000, conversionRate: 0.02, averageTicketBRL: 100 }).total!;
    // 2 de 10 páginas sem Google x impacto 0,9 = 18% de 10.000 = 1.800 visitas; x 2% x R$ 100 = R$ 3.600
    expect(total.visits).toBe(1800);
    expect(total.minBRL).toBe(1800);
    expect(total.maxBRL).toBe(5400);
    expect(total.headline).not.toContain("médios");
  });

  it("só faz a conta com os três números do usuário (visitas, conversão e ticket)", async () => {
    const { resolveAssumptions } = await import("@/lib/loss");
    expect(resolveAssumptions()).toBeUndefined();
    expect(resolveAssumptions({ monthlyVisits: 800 })).toBeUndefined();
    expect(resolveAssumptions({ monthlyVisits: 800, conversionRate: 0.02 })).toBeUndefined();
    expect(resolveAssumptions({ monthlyVisits: 800, conversionRate: 0.02, averageTicketBRL: 90 })).toEqual({
      monthlyVisits: 800,
      conversionRate: 0.02,
      averageTicketBRL: 90,
      provided: true,
    });
    const base = { id: "noindex", category: "indexability" as const, severity: "critical" as const, title: "", description: "", recommendation: "" };
    const none = estimateLoss([{ ...base, affectedUrls: ["a"] }], 10);
    expect(none.total).toBeUndefined();
    expect(none.perIssue.size).toBe(0);
    expect(estimateLoss([{ ...base, affectedUrls: ["a"] }], 10, { monthlyVisits: 10_000, conversionRate: 0.02, averageTicketBRL: 100 }).total!.headline).toContain("Conta feita com os seus números");
  });

  it("não conta duas vezes a mesma visita", () => {
    const base = { category: "indexability" as const, severity: "critical" as const, title: "", description: "", recommendation: "" };
    const all = ["a"];
    const { total } = estimateLoss(
      [
        { ...base, id: "noindex", affectedUrls: all },
        { ...base, id: "page-5xx", affectedUrls: all },
      ],
      1,
      { monthlyVisits: 1000, conversionRate: 0.01, averageTicketBRL: 100 },
    );
    expect(total!.visits).toBeLessThanOrEqual(950);
  });
});

describe("acesso por plano", () => {
  it("Starter, Pro e Agência veem todas as correções", () => {
    expect(applyFixAccess(report, "starter")).toBe(report);
    expect(applyFixAccess(report, "pro")).toBe(report);
    expect(applyFixAccess(report, "agency")).toBe(report);
  });

  it("Grátis vê só a correção de uma melhoria simples; críticos e importantes ficam trancados, mas a perda em R$ aparece", () => {
    const free = applyFixAccess(report, "free");
    const withFix = free.issues.filter((i) => i.fix);
    const open = withFix.filter((i) => !i.fix!.locked);
    expect(open).toHaveLength(FREE_UNLOCKED_FIXES);
    expect(open[0].severity).toBe("notice");
    expect(open[0].id).toBe(report.issues.find((i) => i.fix && i.severity === "notice")!.id);
    const serious = withFix.filter((i) => i.severity !== "notice");
    expect(serious.length).toBeGreaterThan(0);
    expect(serious.every((i) => i.fix!.locked)).toBe(true);
    for (const i of withFix.filter((i) => i.fix!.locked)) {
      expect(i.fix!.items).toEqual([]);
      expect(i.fix!.prompts).toEqual([]);
    }
    expect(free.loss).toEqual(report.loss);
  });
});
