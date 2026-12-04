import { beforeEach, describe, expect, it, vi } from "vitest";
import { reportToCsv, csvCell, CSV_BOM } from "@/lib/export/csv";
import { diffAudits } from "@/lib/history/diff";
import { PLANS } from "@/lib/billing/plans";
import type { AuditReport, Issue } from "@/lib/report-types";

const issue = (id: string, n = 1, extra: Partial<Issue> = {}): Issue => ({
  id,
  category: "onpage",
  severity: "warning",
  title: `Problema ${id}`,
  description: "",
  recommendation: `Corrija ${id}`,
  affectedUrls: Array.from({ length: n }, (_, i) => `https://a.com/${i}`),
  ...extra,
});
const report = (score: number, issues: Issue[]): AuditReport => ({
  url: "https://a.com/",
  scannedAt: "2026-12-01T00:00:00.000Z",
  pagesCrawled: 10,
  score,
  categories: [],
  issues,
});

describe("diffAudits", () => {
  const prev = report(72, [issue("title-missing", 2), issue("no-hsts"), issue("h1", 3)]);
  const curr = report(81, [issue("title-missing", 2), issue("broken-links", 4), issue("h1", 3)]);

  it("separa novos, corrigidos e ainda abertos", () => {
    const d = diffAudits(prev, curr);
    expect(d.previousScore).toBe(72);
    expect(d.currentScore).toBe(81);
    expect(d.scoreDelta).toBe(9);
    expect(d.newIssues.map((i) => i.id)).toEqual(["broken-links"]);
    expect(d.fixedIssues.map((i) => i.id)).toEqual(["no-hsts"]);
    expect(d.stillOpen).toBe(2);
  });

  it("silenciados saem dos novos, dos corrigidos e dos abertos", () => {
    const d = diffAudits(prev, curr, ["broken-links", "no-hsts", "h1"]);
    expect(d.newIssues).toEqual([]);
    expect(d.fixedIssues).toEqual([]);
    expect(d.stillOpen).toBe(1);
  });

  it("dica não conta como problema", () => {
    const d = diffAudits(report(80, []), report(80, [issue("tip-x", 1, { advisory: true })]));
    expect(d.newIssues).toEqual([]);
    expect(d.stillOpen).toBe(0);
  });
});

describe("CSV", () => {
  it("começa com BOM UTF-8, cabeçalho e uma linha por problema × URL", () => {
    const csv = reportToCsv(report(80, [issue("a", 2), issue("b", 1)]), "pt");
    expect(csv.startsWith(CSV_BOM)).toBe(true);
    const lines = csv.slice(1).trimEnd().split("\r\n");
    expect(lines[0]).toBe("id_do_check,titulo,gravidade,impacto,categoria,url,recomendacao");
    expect(lines).toHaveLength(4);
    expect(lines[1]).toContain("a,Problema a,Atenção,");
    expect(lines[1]).toContain("https://a.com/0,Corrija a");
    expect(lines[2]).toContain("https://a.com/1");
  });

  it("usa cabeçalho e rótulos em inglês", () => {
    const csv = reportToCsv(report(80, [issue("a")]), "en");
    expect(csv.slice(1).split("\r\n")[0]).toBe("check_id,title,severity,impact,category,url,recommendation");
    expect(csv).toContain(",Warning,");
  });

  it("problema sem URL gera uma linha com a URL vazia", () => {
    const lines = reportToCsv(report(80, [issue("a", 0)])).slice(1).trimEnd().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith(",,Corrija a")).toBe(true);
  });

  it("escapa vírgula, aspas, quebra de linha e fórmulas", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('diz "oi"')).toBe('"diz ""oi"""');
    expect(csvCell("linha1\nlinha2")).toBe('"linha1\nlinha2"');
    expect(csvCell("=SOMA(A1)")).toBe("'=SOMA(A1)");
    expect(csvCell("simples")).toBe("simples");
    const csv = reportToCsv(report(80, [issue("a", 1, { title: 'Título, com "aspas"', recommendation: "passo 1\npasso 2" })]));
    expect(csv).toContain('"Título, com ""aspas"""');
    expect(csv).toContain('"passo 1\npasso 2"');
  });
});

describe("plano", () => {
  it("só os planos pagos exportam CSV", () => {
    expect(PLANS.free.limits.csvExport).toBe(false);
    for (const id of ["starter", "pro", "agency"] as const) expect(PLANS[id].limits.csvExport).toBe(true);
  });
});

// --- rota ---
const state = vi.hoisted(() => ({ user: null as { id: string } | null, plan: "free", row: null as unknown, eq: [] as [string, unknown][] }));
vi.mock("@/lib/supabase/server", () => ({
  getCurrentUser: async () => {
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => (state.eq.push([c, v]), q),
      maybeSingle: async () => ({ data: state.row }),
    };
    return { supabase: { from: () => q }, user: state.user };
  },
}));
vi.mock("@/components/dashboard/plan", () => ({ planOf: async () => state.plan }));
vi.mock("@/lib/billing", () => ({ getBilling: () => ({ listMuted: async () => ["muted-one"] }) }));

const ID = "11111111-1111-4111-8111-111111111111";
async function call(id = ID, qs = "") {
  const { GET } = await import("@/app/api/audits/[id]/export.csv/route");
  return GET(new Request(`http://x/api/audits/${id}/export.csv${qs}`), { params: Promise.resolve({ id }) });
}

describe("GET /api/audits/:id/export.csv", () => {
  beforeEach(() => {
    state.user = { id: "u1" };
    state.plan = "starter";
    state.eq = [];
    state.row = { id: ID, user_id: "u1", created_at: "2026-12-01T10:00:00Z", report: report(80, [issue("a", 1), issue("muted-one", 1)]) };
  });

  it("401 sem login", async () => {
    state.user = null;
    expect((await call()).status).toBe(401);
  });

  it("404 para id inválido ou auditoria de outra conta", async () => {
    expect((await call("nao-uuid")).status).toBe(404);
    state.row = null;
    expect((await call()).status).toBe(404);
    state.row = { id: ID, user_id: "outro", created_at: "2026-12-01T10:00:00Z", report: report(80, []) };
    expect((await call()).status).toBe(404);
  });

  it("consulta filtra pelo dono", async () => {
    await call();
    expect(state.eq).toContainEqual(["user_id", "u1"]);
  });

  it("403 no plano Grátis, com sinal de upgrade", async () => {
    state.plan = "free";
    const res = await call();
    expect(res.status).toBe(403);
    expect((await res.json()).upgrade).toBe(true);
  });

  it("200 em plano pago: CSV com BOM, Content-Disposition e sem silenciados", async () => {
    const res = await call(ID, "?lang=en");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="hedoseo-a.com-2026-12-01.csv"');
    const buf = new Uint8Array(await res.arrayBuffer());
    expect([...buf.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder().decode(buf);
    expect(text).toContain("check_id,title");
    expect(text).toContain("Problema a");
    expect(text).not.toContain("muted-one");
  });
});
