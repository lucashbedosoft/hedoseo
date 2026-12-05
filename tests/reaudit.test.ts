import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuditReport } from "@/lib/report-types";

const runAudit = vi.fn();
const sendEmail = vi.fn(async () => true);
vi.mock("@/lib/audit", () => ({ runAudit: (...a: unknown[]) => runAudit(...a) }));
vi.mock("@/lib/email", () => ({ sendEmail: () => sendEmail(), buildAlertEmail: () => ({ subject: "s", html: "h", text: "t" }) }));

import { dueSites, reauditSite } from "@/lib/history/reaudit";
import type { SiteRow } from "@/lib/history/save";

type Row = Record<string, unknown>;

/** Supabase falso em memória: só os filtros que a reauditoria usa. */
function fakeDb(tables: Record<string, Row[]>) {
  function query(table: string) {
    const filters: ((r: Row) => boolean)[] = [];
    let order: { col: string; asc: boolean } | null = null;
    let limit = Infinity;
    let patch: Row | null = null;
    let insert: Row | null = null;
    const rows = () => {
      let out = (tables[table] ??= []).filter((r) => filters.every((f) => f(r)));
      if (order) {
        const { col, asc } = order;
        out = [...out].sort((a, b) => String(a[col] ?? "").localeCompare(String(b[col] ?? "")) * (asc ? 1 : -1));
      }
      return out.slice(0, limit);
    };
    const run = () => {
      if (insert) {
        const row = { id: `a${tables[table].length + 1}`, ...insert };
        tables[table].push(row);
        return [row];
      }
      const out = rows();
      if (patch) for (const r of out) Object.assign(r, patch);
      return out;
    };
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
      neq: (c: string, v: unknown) => (filters.push((r) => r[c] !== v), q),
      gt: (c: string, v: string) => (filters.push((r) => String(r[c]) > v), q),
      order: (col: string, o: { ascending: boolean }) => ((order = { col, asc: o.ascending }), q),
      limit: (n: number) => ((limit = n), q),
      update: (p: Row) => ((patch = p), q),
      insert: (p: Row) => ((tables[table] ??= [], insert = p), q),
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
      single: async () => ({ data: run()[0], error: null }),
      then: (ok: (v: { data: Row[]; error: null }) => unknown) => Promise.resolve({ data: run(), error: null }).then(ok),
    };
    return q;
  }
  return {
    from: query,
    auth: { admin: { getUserById: async () => ({ data: { user: { email: "dono@x.com" } } }) } },
  } as unknown as SupabaseClient;
}

const NOW = new Date("2026-12-20T12:00:00Z");
const OLD = "2026-12-01T00:00:00.000Z";

function site(id: string, userId: string, created: string, last: string | null = OLD): Row {
  return { id, user_id: userId, url: `https://${id}.com/`, weekly_enabled: true, email_alerts: true, created_at: created, last_audited_at: last };
}

describe("dueSites", () => {
  it("cada conta entra com no máximo os sites do plano, os cadastrados primeiro", async () => {
    const sites = [
      site("starter-1", "u1", "2026-01-01"),
      // criados direto pela API do Supabase, além do limite do Starter (1 site)
      ...Array.from({ length: 30 }, (_, i) => site(`extra-${i}`, "u1", `2026-02-${String(i + 1).padStart(2, "0")}`, null)),
      site("pro-a", "u2", "2026-01-01"),
      site("pro-b", "u2", "2026-01-02"),
      site("free-1", "u3", "2026-01-01"),
    ];
    const db = fakeDb({
      subscriptions: [
        { account_id: "u1", plan: "starter", status: "active", current_period_end: "2027-01-01T00:00:00Z" },
        { account_id: "u2", plan: "pro", status: "active", current_period_end: "2027-01-01T00:00:00Z" },
      ],
      sites,
    });
    const due = await dueSites(db, 80, NOW);
    expect(due.map((s) => s.id).sort()).toEqual(["pro-a", "pro-b", "starter-1"]);
  });

  it("site auditado há menos de 7 dias fica de fora", async () => {
    const db = fakeDb({
      subscriptions: [{ account_id: "u2", plan: "pro", status: "active", current_period_end: "2027-01-01T00:00:00Z" }],
      sites: [site("novo", "u2", "2026-01-01", "2026-12-18T00:00:00.000Z"), site("velho", "u2", "2026-01-02")],
    });
    expect((await dueSites(db, 80, NOW)).map((s) => s.id)).toEqual(["velho"]);
  });
});

function report(score: number, critical = 0): AuditReport {
  return {
    url: "https://s.com/",
    score,
    lang: "pt",
    pagesCrawled: 1,
    scannedAt: NOW.toISOString(),
    issues: Array.from({ length: critical }, (_, i) => ({ id: `crit-${i}`, severity: "critical", category: "indexability", affectedUrls: ["https://s.com/"] })),
  } as unknown as AuditReport;
}

describe("reauditSite", () => {
  beforeEach(() => {
    runAudit.mockReset();
    sendEmail.mockClear();
  });

  it("compara só com a última reauditoria: sem nenhuma anterior, não alerta", async () => {
    const s = site("s", "u2", "2026-01-01") as unknown as SiteRow;
    // a manual (com o limite de páginas do plano) teve nota 95; a reauditoria de 30 páginas dá 60
    const db = fakeDb({ audits: [{ id: "m", site_id: "s", trigger: "manual", report: report(95), created_at: OLD }], sites: [s as unknown as Row] });
    runAudit.mockResolvedValue(report(60, 2));
    const r = await reauditSite(db, s, "https://app");
    expect(r).toMatchObject({ ok: true, alerted: false });
    expect(sendEmail).not.toHaveBeenCalled();
    expect(runAudit.mock.calls[0][1]).toEqual({ pageSpeed: false });
  });

  it("alerta quando a nota cai em relação à reauditoria anterior", async () => {
    const s = site("s", "u2", "2026-01-01") as unknown as SiteRow;
    const db = fakeDb({
      audits: [
        { id: "a1", site_id: "s", trigger: "scheduled", report: report(90), created_at: "2026-12-01" },
        { id: "m", site_id: "s", trigger: "manual", report: report(40), created_at: "2026-12-10" },
      ],
      sites: [s as unknown as Row],
    });
    runAudit.mockResolvedValue(report(60));
    expect(await reauditSite(db, s, "https://app")).toMatchObject({ ok: true, alerted: true });
  });
});
