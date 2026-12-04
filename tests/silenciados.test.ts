import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ session: null as { id: string; email: string } | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/billing/session", () => ({ getSessionUser: async () => auth.session }));
import { DELETE, GET, POST } from "@/app/api/sites/muted/route";
import { setBillingForTests } from "@/lib/billing";
import { createBilling } from "@/lib/billing/billing";
import { reportForOwner } from "@/lib/billing/muted-site";
import { MemoryBillingStore } from "@/lib/billing/store-memory";
import { computeImpact, countByImpact } from "@/lib/loss";
import { applyMuted } from "@/lib/muted";
import type { AuditReport, Category, Issue, Severity } from "@/lib/report-types";
import { scoreReport } from "@/lib/scoring";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("store em memória: avisos silenciados", () => {
  it("guarda por conta e por site, sem repetir, e desfaz", async () => {
    const s = new MemoryBillingStore();
    await s.muteIssue(A, "exemplo.com.br", "missing-title");
    await s.muteIssue(A, "exemplo.com.br", "missing-title");
    await s.muteIssue(A, "exemplo.com.br", "noindex");
    await s.muteIssue(A, "outro.com", "noindex");
    await s.muteIssue(B, "exemplo.com.br", "h1-missing");
    expect(await s.listMutedIssues(A, "exemplo.com.br")).toEqual(["missing-title", "noindex"]);
    expect(await s.listMutedIssues(A, "outro.com")).toEqual(["noindex"]);
    expect(await s.listMutedIssues(B, "exemplo.com.br")).toEqual(["h1-missing"]);
    await s.unmuteIssue(A, "exemplo.com.br", "noindex");
    await s.unmuteIssue(A, "exemplo.com.br", "noindex");
    await s.unmuteIssue(A, "nunca.com", "x");
    expect(await s.listMutedIssues(A, "exemplo.com.br")).toEqual(["missing-title"]);
    expect(await s.listMutedIssues(A, "vazio.com")).toEqual([]);
  });
});

describe("API /api/sites/muted", () => {
  beforeEach(() => {
    setBillingForTests(createBilling({ store: new MemoryBillingStore(), mp: null, config: { appUrl: "https://app.test", ipSalt: "s" } }));
    auth.session = { id: A, email: "a@a.com" };
  });
  afterEach(() => {
    setBillingForTests(null);
    auth.session = null;
  });

  const call = (fn: typeof POST, body: unknown) =>
    fn(new Request("https://app.test/api/sites/muted", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
  const list = (site: string) => GET(new Request(`https://app.test/api/sites/muted?site=${encodeURIComponent(site)}`));

  it("exige login", async () => {
    auth.session = null;
    expect((await call(POST, { site: "a.com", checkId: "noindex" })).status).toBe(401);
    expect((await call(DELETE, { site: "a.com", checkId: "noindex" })).status).toBe(401);
    expect((await list("a.com")).status).toBe(401);
  });

  it("valida o corpo e o site", async () => {
    expect((await call(POST, {})).status).toBe(400);
    expect((await call(POST, { site: "a.com" })).status).toBe(400);
    expect((await call(POST, { site: "a.com", checkId: "tem espaço" })).status).toBe(400);
    expect((await call(POST, { site: "a.com", checkId: "x".repeat(65) })).status).toBe(400);
    expect((await call(POST, { site: "ftp://a.com", checkId: "noindex" })).status).toBe(400);
    expect((await call(POST, { site: "http://", checkId: "noindex" })).status).toBe(400);
    expect((await call(DELETE, { site: 5, checkId: "noindex" })).status).toBe(400);
    expect((await GET(new Request("https://app.test/api/sites/muted"))).status).toBe(400);
    const bad = await fetchRaw(POST, "{não é json");
    expect(bad.status).toBe(400);
    const en = await call(POST, { lang: "en" });
    expect((await en.json()).error).toMatch(/Send/);
  });

  it("normaliza o host: www, caminho e maiúsculas viram o mesmo site", async () => {
    const r = await call(POST, { site: "https://WWW.Exemplo.com.br/blog?x=1", checkId: "Missing-Title" });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ site: "exemplo.com.br", muted: ["missing-title"] });
    expect(await (await list("exemplo.com.br")).json()).toEqual({ site: "exemplo.com.br", muted: ["missing-title"] });
  });

  it("é idempotente: silenciar duas vezes e desfazer duas vezes dão o mesmo resultado", async () => {
    const body = { site: "a.com", checkId: "noindex" };
    expect(await (await call(POST, body)).json()).toMatchObject({ muted: ["noindex"] });
    expect(await (await call(POST, body)).json()).toMatchObject({ muted: ["noindex"] });
    expect((await call(DELETE, body)).status).toBe(200);
    expect(await (await call(DELETE, body)).json()).toMatchObject({ muted: [] });
  });

  it("cada conta vê só os próprios silenciados", async () => {
    await call(POST, { site: "a.com", checkId: "noindex" });
    auth.session = { id: B, email: "b@b.com" };
    expect(await (await list("a.com")).json()).toEqual({ site: "a.com", muted: [] });
  });

  it("limita quantos avisos cabem por site", async () => {
    for (let i = 0; i < 300; i++) await call(POST, { site: "a.com", checkId: `c-${i}` });
    expect((await call(POST, { site: "a.com", checkId: "um-a-mais" })).status).toBe(409);
    // repetir um que já está silenciado continua valendo
    expect((await call(POST, { site: "a.com", checkId: "c-0" })).status).toBe(200);
  });
});

function fetchRaw(fn: typeof POST, raw: string) {
  return fn(new Request("https://app.test/api/sites/muted", { method: "POST", body: raw }));
}

const pagesOf = (n: number) => Array.from({ length: n }, (_, k) => `https://a.com/p${k}`);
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
const PAGES = 10;
function build(issues: Issue[], extra: Partial<AuditReport> = {}): AuditReport {
  const withImpact = issues.map((i) => ({ ...i, impact: computeImpact(i, PAGES) }));
  const { score, categories } = scoreReport(withImpact, PAGES, { homeUrls: ["https://a.com/"] });
  return { url: "https://a.com/", scannedAt: "2026-12-05T00:00:00Z", pagesCrawled: PAGES, score, categories, issues: withImpact, lang: "pt", ...extra };
}

describe("nota e números sem os avisos silenciados", () => {
  const issues = [
    mk("missing-title", "critical", pagesOf(4)),
    mk("meta-description-missing", "warning", pagesOf(10)),
    mk("img-alt", "notice", pagesOf(2)),
    mk("dica", "notice", pagesOf(1), { advisory: true }),
  ];
  const report = build(issues);

  it("sem nada silenciado devolve a mesma nota e as mesmas listas", () => {
    const v = applyMuted(report, [], "a.com");
    expect(v.score).toBe(report.score);
    expect(v.categories).toEqual(report.categories);
    expect(v.issues).toEqual(report.issues);
    expect(v.muted).toBeUndefined();
    expect(v.mutedSite).toBe("a.com");
  });

  it("a nota é a de um relatório sem esses problemas, e eles vão para muted", () => {
    const v = applyMuted(report, ["missing-title", "meta-description-missing"], "a.com");
    const expected = scoreReport(report.issues.filter((i) => !["missing-title", "meta-description-missing"].includes(i.id)), PAGES, { homeUrls: ["https://a.com/"] });
    expect(v.score).toBe(expected.score);
    expect(v.score).toBeGreaterThan(report.score);
    expect(v.categories).toEqual(expected.categories);
    expect(v.issues.map((i) => i.id).sort()).toEqual(["dica", "img-alt"]);
    expect(v.muted?.map((i) => i.id).sort()).toEqual(["meta-description-missing", "missing-title"]);
  });

  it("os números de impacto e a contagem por gravidade não incluem os silenciados", () => {
    const before = countByImpact(report.issues);
    const v = applyMuted(report, ["missing-title"], "a.com");
    const after = countByImpact(v.issues);
    expect(after.high + after.medium + after.low).toBe(before.high + before.medium + before.low - 1);
    expect(v.issues.some((i) => i.severity === "critical")).toBe(false);
  });

  it("silenciar o crítico tira o teto de nota; todos silenciados dá 100", () => {
    expect(report.score).toBeLessThanOrEqual(94);
    const v = applyMuted(report, issues.map((i) => i.id), "a.com");
    expect(v.score).toBe(100);
    expect(v.issues).toEqual([]);
  });

  it("um bloqueio na home (robots fechando o site) deixa de limitar a nota quando silenciado", () => {
    const blocked = build([mk("robots-blocks-all", "critical", ["https://a.com/robots.txt"]), mk("img-alt", "notice", pagesOf(1))]);
    expect(blocked.score).toBeLessThanOrEqual(39);
    expect(applyMuted(blocked, ["robots-blocks-all"], "a.com").score).toBeGreaterThan(80);
    const home = build([mk("noindex", "critical", ["https://a.com/"])]);
    expect(home.score).toBeLessThanOrEqual(39);
    // a home pode vir com o endereço sem a barra final ou com www
    const wwwHome = build([mk("noindex", "critical", ["https://www.a.com/"])]);
    expect(applyMuted({ ...wwwHome, muted: [] }, [], "a.com").score).toBe(wwwHome.score);
  });

  it("voltar a mostrar restaura a nota e a lista originais, e não altera o relatório recebido", () => {
    const snapshot = JSON.stringify(report);
    const muted = applyMuted(report, ["missing-title"], "a.com");
    const back = applyMuted(muted, [], "a.com");
    expect(back.score).toBe(report.score);
    expect(back.categories).toEqual(report.categories);
    expect(back.issues.map((i) => i.id).sort()).toEqual(report.issues.map((i) => i.id).sort());
    expect(back.muted).toBeUndefined();
    expect(JSON.stringify(report)).toBe(snapshot);
  });

  it("silenciar de novo o que já estava silenciado não muda nada", () => {
    const once = applyMuted(report, ["img-alt"], "a.com");
    const twice = applyMuted(once, ["img-alt"], "a.com");
    expect(twice.score).toBe(once.score);
    expect(twice.muted).toHaveLength(1);
  });

  it("id que não está neste relatório é ignorado", () => {
    expect(applyMuted(report, ["nao-existe"], "a.com").score).toBe(report.score);
  });

  it("a perda em R$ é refeita sem os silenciados", () => {
    const loss = { visits: 100, minBRL: 100, maxBRL: 200, headline: "", assumptions: { monthlyVisits: 10_000, conversionRate: 0.02, averageTicketBRL: 100, provided: true } };
    const withLoss = build(issues, { loss });
    const v = applyMuted(withLoss, issues.filter((i) => !i.advisory).map((i) => i.id), "a.com");
    expect(v.loss?.maxBRL ?? 0).toBe(0);
  });
});

describe("visão do dono (reportForOwner)", () => {
  const report = build([mk("missing-title", "critical", pagesOf(4)), mk("img-alt", "notice", pagesOf(2))]);

  it("aplica os silenciados do site (host normalizado) e liga mutedSite", async () => {
    const store = new MemoryBillingStore();
    const billing = createBilling({ store, mp: null, config: { appUrl: "https://app.test", ipSalt: "s" } });
    await store.muteIssue(A, "a.com", "missing-title");
    const v = await reportForOwner(billing, A, report);
    expect(v.mutedSite).toBe("a.com");
    expect(v.muted?.map((i) => i.id)).toEqual(["missing-title"]);
    expect(v.score).toBeGreaterThan(report.score);
    // outra conta não é afetada
    expect((await reportForOwner(billing, B, report)).score).toBe(report.score);
  });

  it("se o banco falhar devolve o relatório como veio, sem a ação de silenciar", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const v = await reportForOwner({ listMuted: async () => Promise.reject(new Error("fora do ar")) }, A, report);
    expect(v).toBe(report);
    expect(v.mutedSite).toBeUndefined();
    spy.mockRestore();
  });
});
