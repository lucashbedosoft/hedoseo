import { describe, expect, it } from "vitest";
import { cashMetrics, feeRatesFromEnv, funnel, isAdminEmail, monthlyValue, subscriptionMetrics, type SubRow } from "@/lib/metrics/compute";

const now = new Date("2026-12-15T12:00:00Z");
const days = (d: number) => new Date(now.getTime() + d * 86_400_000);
const sub = (accountId: string, plan: SubRow["plan"], end: Date | null, extra: Partial<SubRow> = {}): SubRow => ({
  accountId, plan, interval: "month", status: "active", currentPeriodEnd: end, ...extra,
});

describe("métricas de assinatura", () => {
  it("MRR soma ativas, divide o anual por 12 e não conta a mesma conta duas vezes", () => {
    expect(monthlyValue("starter", "year")).toBeCloseTo(32.5);
    const m = subscriptionMetrics(
      [
        sub("a", "starter", days(10)),
        sub("b", "pro", days(200), { interval: "year" }),
        sub("c", "pro", days(5)),
        sub("c", "starter", days(20)), // mesma conta com duas: vale a maior
        sub("d", "agency", days(3), { status: "cancelled" }), // tem acesso, mas não é recorrente
        sub("e", "pro", null, { status: "pending" }),
      ],
      now,
    );
    expect(m.mrrBRL).toBe(50 + 82.5 + 127);
    expect(m.payingAccounts).toBe(4);
    expect(m.byPlan).toEqual({ starter: 1, pro: 2, agency: 1 });
  });

  it("churn: venceu em 30 dias e não renovou; quem renovou ou venceu há mais tempo não conta", () => {
    const m = subscriptionMetrics(
      [
        sub("a", "starter", days(10)),
        sub("b", "starter", days(-5)), // saiu
        sub("c", "starter", days(-5)), // venceu um Pix...
        sub("c", "starter", days(25)), // ...mas pagou outro
        sub("d", "pro", days(-90)), // saiu há muito tempo
      ],
      now,
    );
    expect(m.churnedAccounts).toBe(1);
    expect(m.churnRate).toBeCloseTo(1 / 3);
    expect(subscriptionMetrics([], now).churnRate).toBeNull();
  });
});

describe("caixa e funil", () => {
  it("desconta a taxa de cada forma de pagamento", () => {
    const c = cashMetrics([{ method: "pix", amountBRL: 390 }, { method: "card", amountBRL: 127 }]);
    expect(c.grossBRL).toBe(517);
    expect(c.feesBRL).toBe(Math.round((390 * 0.0099 + 127 * 0.0498) * 100) / 100);
    expect(c.netBRL).toBe(Math.round((517 - c.feesBRL) * 100) / 100);
    expect(feeRatesFromEnv({ MP_FEE_PIX_PERCENT: "1,5", MP_FEE_CARD_PERCENT: "abc" })).toEqual({ pix: 1.5, card: 4.98 });
  });

  it("funil calcula a passagem entre passos e não divide por zero", () => {
    const f = funnel({ audits: 200, unlockClicks: 40, checkoutClicks: 10, newPaying: 2 });
    expect(f.map((s) => s.fromPrevious)).toEqual([null, 0.2, 0.25, 0.2]);
    expect(funnel({ audits: 0, unlockClicks: 0, checkoutClicks: 0, newPaying: 0 })[1].fromPrevious).toBeNull();
  });

  it("só e-mails de ADMIN_EMAILS entram; lista vazia não libera ninguém", () => {
    const env = { ADMIN_EMAILS: "dono@ex.com, Socio@Ex.com" };
    expect(isAdminEmail("SOCIO@ex.com", env)).toBe(true);
    expect(isAdminEmail("outro@ex.com", env)).toBe(false);
    expect(isAdminEmail("dono@ex.com", {})).toBe(false);
    expect(isAdminEmail(null, env)).toBe(false);
  });
});
