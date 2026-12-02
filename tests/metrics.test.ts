import { describe, expect, it } from "vitest";
import {
  cashFlow,
  funnelFromEvents,
  funnelSteps,
  monthKeySP,
  monthRangeSP,
  retention,
  revenueMetrics,
  startOfDaySP,
  subscribedSince,
  unitCost,
  unitEconomics,
  type SubRow,
} from "@/lib/metrics/compute";
import { MemoryBillingStore } from "@/lib/billing/store-memory";

const now = new Date("2026-12-20T15:00:00Z");
const DAY = 24 * 3600_000;
const ago = (d: number) => new Date(now.getTime() - d * DAY);
const ahead = (d: number) => new Date(now.getTime() + d * DAY);

let n = 0;
const sub = (p: Partial<SubRow>): SubRow => ({
  id: `s${++n}`,
  accountId: `a${n}`,
  email: `c${n}@ex.com`,
  plan: "pro",
  cycle: "monthly",
  status: "active",
  currentPeriodEnd: ahead(20),
  startedAt: ago(60),
  cancelledAt: null,
  createdAt: ago(60),
  ...p,
});

describe("datas em São Paulo", () => {
  it("dia e mês seguem UTC-3", () => {
    expect(startOfDaySP(new Date("2026-12-20T02:00:00Z")).toISOString()).toBe("2026-12-19T03:00:00.000Z");
    expect(monthKeySP(new Date("2027-01-01T02:00:00Z"))).toBe("2026-12");
    expect(monthRangeSP("2026-12")).toEqual({ from: new Date("2026-12-01T03:00:00Z"), to: new Date("2027-01-01T03:00:00Z") });
  });
});

describe("MRR", () => {
  it("soma ativas, anual como 1/12 e uma assinatura por conta", () => {
    const r = revenueMetrics(
      [
        sub({}),
        sub({ cycle: "annual" }),
        sub({ plan: "agency" }),
        sub({ status: "cancelled", cancelledAt: ago(40) }), // cancelada antes do mês: tem acesso mas não renova
        sub({ status: "pending", startedAt: null, currentPeriodEnd: null }),
        sub({ currentPeriodEnd: ago(40) }), // Pix vencido há tempo
      ],
      now,
    );
    expect(r.mrr).toBe(147 + 122.5 + 397);
    expect(r.recurringAccounts).toBe(3);
    expect(r.subscribers).toBe(4);
    expect(r.arr).toBe(Math.round((147 + 122.5 + 397) * 12 * 100) / 100);
  });

  it("New e Churned MRR do mês", () => {
    const subs = [
      sub({ startedAt: ago(5) }), // nova
      sub({ cycle: "annual", startedAt: ago(3) }), // nova anual
      sub({ status: "cancelled", cancelledAt: ago(2) }), // perdida (cartão cancelado)
      sub({ currentPeriodEnd: ago(1) }), // perdida (Pix venceu e não renovou)
      sub({}), // base
    ];
    const r = revenueMetrics(subs, now);
    expect(r.newMrr).toBe(269.5);
    expect(r.newCount).toBe(2);
    expect(r.churnedMrr).toBe(294);
    expect(r.churnedCount).toBe(2);
    expect(r.netNewMrr).toBe(-24.5);
    // início do mês: 3 contas (2 perdidas + 1 base)
    expect(r.logoChurnRate).toBeCloseTo(2 / 3);
  });

  it("troca de Pix para cartão na mesma conta não é churn", () => {
    const r = revenueMetrics(
      [sub({ accountId: "x", currentPeriodEnd: ago(1) }), sub({ accountId: "x", startedAt: ago(70), currentPeriodEnd: ahead(30) })],
      now,
    );
    expect(r.churnedMrr).toBe(0);
    expect(r.mrr).toBe(147);
  });
});

describe("fluxo de caixa", () => {
  it("entradas aprovadas do mês menos custos lançados", () => {
    const c = cashFlow(
      [
        { amountBRL: 147, status: "approved", approvedAt: ago(3) },
        { amountBRL: 1470, status: "approved", approvedAt: ago(10) },
        { amountBRL: 147, status: "rejected", approvedAt: null },
        { amountBRL: 147, status: "approved", approvedAt: ago(30) }, // mês anterior
      ],
      [
        { id: "1", month: "2026-12", kind: "infra", label: "Vercel", amountBRL: 110 },
        { id: "2", month: "2026-12", kind: "marketing", label: "Ads", amountBRL: 500 },
        { id: "3", month: "2026-11", kind: "infra", label: "Vercel", amountBRL: 110 },
      ],
      "2026-12",
    );
    expect(c).toMatchObject({ cashIn: 1617, payments: 2, cashOut: 610, net: 1007 });
    expect(c.costs).toEqual({ api: 0, infra: 110, marketing: 500, other: 0 });
  });
});

describe("funil", () => {
  it("conta pessoas distintas por etapa e a conversão entre etapas", () => {
    const e = (name: string, v: string, d = 0) => ({ name, visitorId: v, accountId: null, createdAt: ago(d) });
    const c = funnelFromEvents(
      [e("scan", "v1"), e("scan", "v1"), e("scan", "v2"), e("scan", "v3"), e("scan", "v4"), e("result_view", "v1"), e("result_view", "v2"), e("unlock_click", "v1"), e("scan", "old", 3)],
      ago(1),
    );
    expect(c).toMatchObject({ scans: 5, scanVisitors: 4, resultViews: 2, unlockClicks: 1 });
    const steps = funnelSteps(c, subscribedSince([sub({ startedAt: ago(0.5) })], ago(1)));
    expect(steps.map((s) => s.count)).toEqual([4, 2, 1, 0, 1]);
    expect(steps[1].fromPrev).toBe(0.5);
    expect(steps[4].fromPrev).toBeNull(); // etapa anterior com 0
  });
});

describe("retenção", () => {
  it("separa engajados (2+ auditorias próprias em 14 dias) de quem está em risco", () => {
    const a = sub({ accountId: "a" });
    const b = sub({ accountId: "b" });
    const c = sub({ accountId: "c", status: "cancelled", cancelledAt: ago(2), currentPeriodEnd: ahead(5) });
    const d = sub({ accountId: "d", startedAt: ago(3) });
    const r = retention(
      [a, b, c, d],
      [
        { accountId: "a", manual: 3, scheduled: 2, lastAt: ago(1) },
        { accountId: "b", manual: 0, scheduled: 2, lastAt: ago(2) }, // só as automáticas: risco
      ],
      now,
    );
    expect(r.engaged.map((x) => x.accountId)).toEqual(["a"]);
    expect(r.atRisk.map((x) => x.accountId).sort()).toEqual(["b", "c", "d"]);
    expect(r.atRisk[0]).toMatchObject({ accountId: "c", cancelling: true });
    expect(r.atRisk.find((x) => x.accountId === "d")?.isNew).toBe(true);
    // novos não entram na taxa: a engajado, b e c não
    expect(r.engagedRate).toBeCloseTo(1 / 3);
  });
});

describe("custo por assinante", () => {
  it("só API e infra entram; marketing fica de fora", () => {
    const u = unitCost(
      [
        { id: "1", month: "2026-12", kind: "api", label: "PageSpeed", amountBRL: 0 },
        { id: "2", month: "2026-12", kind: "infra", label: "Vercel", amountBRL: 120 },
        { id: "3", month: "2026-12", kind: "marketing", label: "Ads", amountBRL: 900 },
      ],
      "2026-12",
      4,
      { pages: 24_000, audits: 60 },
    );
    expect(u).toMatchObject({ apiCost: 120, perSubscriber: 30, per1kPages: 5 });
    expect(unitCost([], "2026-12", 0, { pages: 0, audits: 0 }).perSubscriber).toBeNull();
  });
});

describe("CAC, LTV e payback", () => {
  it("saudável: LTV:CAC ≥ 3 e payback curto", () => {
    const r = unitEconomics({ marketingSpend: 1000, newCustomers: 10, arpa: 147, grossMargin: 0.9, monthlyChurn: 0.04 });
    expect(r.cac).toBe(100);
    expect(r.ltv).toBe(3307.5);
    expect(r.ltvToCac).toBe(33.08);
    expect(r.paybackMonths).toBe(0.8);
    expect(r.alerts.filter((a) => a.level === "bad")).toEqual([]);
  });

  it("alerta vermelho abaixo de 3x e payback acima de 12 meses", () => {
    const r = unitEconomics({ marketingSpend: 30_000, newCustomers: 10, arpa: 147, grossMargin: 0.8, monthlyChurn: 0.06 });
    expect(r.ltvToCac).toBeLessThan(3);
    expect(r.paybackMonths).toBeGreaterThan(12);
    const bad = r.alerts.filter((a) => a.level === "bad").map((a) => a.text).join(" ");
    expect(bad).toMatch(/LTV:CAC/);
    expect(bad).toMatch(/Payback/);
    expect(bad).toMatch(/Churn mensal/);
  });

  it("sem clientes novos ou sem churn não inventa número", () => {
    const r = unitEconomics({ marketingSpend: 500, newCustomers: 0, arpa: 147, grossMargin: 0.9, monthlyChurn: 0 });
    expect(r).toMatchObject({ cac: null, ltv: null, ltvToCac: null, paybackMonths: null });
    expect(r.alerts.map((a) => a.level)).toEqual(["warn", "warn"]);
  });
});

describe("datas da assinatura no store em memória (igual ao gatilho do Postgres)", () => {
  it("marca o início ao ativar e o cancelamento depois de ter pago", async () => {
    const s = new MemoryBillingStore();
    const acc = await s.ensureAccount("00000000-0000-0000-0000-000000000001", "x@ex.com");
    const created = await s.createSubscription({ accountId: acc.id, plan: "pro", method: "card" });
    expect(created.startedAt).toBeNull();
    const active = await s.updateSubscription(created.id, { status: "active" });
    expect(active.startedAt).toBeInstanceOf(Date);
    const cancelled = await s.updateSubscription(created.id, { status: "cancelled" });
    expect(cancelled.cancelledAt).toBeInstanceOf(Date);
    expect(cancelled.startedAt).toEqual(active.startedAt);
    const back = await s.updateSubscription(created.id, { status: "active" });
    expect(back.cancelledAt).toBeNull();
  });
});
