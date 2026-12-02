import { beforeEach, describe, expect, it } from "vitest";
import { createBilling, type Billing } from "@/lib/billing/billing";
import { annualDiscount, monthlyValue, PLANS } from "@/lib/billing/plans";
import { MemoryBillingStore } from "@/lib/billing/store-memory";
import { buildAlertEmail } from "@/lib/email";
import { memoryEvents, track } from "@/lib/events";
import { affectsOf, toFreePreview } from "@/lib/free-preview";
import { compareAudits, shouldAlert } from "@/lib/history/compare";
import { dueSites } from "@/lib/history/reaudit";
import type { AuditReport, Issue, Severity } from "@/lib/report-types";
import { fakeMercadoPago } from "./billing-helpers";

const DAY = 24 * 3600_000;

describe("plano anual", () => {
  let store: MemoryBillingStore;
  let mp: ReturnType<typeof fakeMercadoPago>;
  let billing: Billing;
  let clock: Date;

  beforeEach(() => {
    store = new MemoryBillingStore();
    mp = fakeMercadoPago();
    clock = new Date("2026-12-10T15:00:00Z");
    billing = createBilling({ store, mp: mp.client, config: { appUrl: "https://app.test", ipSalt: "s" }, now: () => clock });
  });

  const newAccount = async () => {
    const { account } = await billing.createAccount(`c${Math.random()}@ex.com`);
    return { account, subject: { kind: "account" as const, accountId: account.id } };
  };

  it("preço: 10x o mensal (2 meses grátis) e MRR de 1/12", () => {
    expect(PLANS.pro.annualPriceBRL).toBe(PLANS.pro.priceBRL * 10);
    expect(Math.round(annualDiscount(PLANS.pro) * 100)).toBe(17);
    expect(monthlyValue(PLANS.pro, "annual")).toBeCloseTo(122.5);
  });

  it("cartão anual: uma cobrança à vista a cada 12 meses e acesso até a próxima", async () => {
    const { account, subject } = await newAccount();
    const r = await billing.startCardCheckout(account.id, "pro", account.email, "annual");
    const sub = (await store.getSubscription(r.subscriptionId))!;
    expect(sub.cycle).toBe("annual");
    const pre = mp.preapprovals.get(sub.mpPreapprovalId!)!;
    expect(pre.auto_recurring).toMatchObject({ transaction_amount: 1470, frequency: 12, frequency_type: "months" });

    Object.assign(pre, { status: "authorized", next_payment_date: new Date(clock.getTime() + 365 * DAY).toISOString() });
    await billing.handleNotification("subscription_preapproval", pre.id);
    expect((await billing.planFor(subject)).plan.id).toBe("pro");
    expect(await billing.payingAccountIds()).toEqual([account.id]);
    const end = (await store.getSubscription(sub.id))!.currentPeriodEnd!.getTime();
    expect(end).toBeGreaterThan(clock.getTime() + 364 * DAY);
  });

  it("pix anual libera 365 dias e não aceita o valor do mensal", async () => {
    const { account, subject } = await newAccount();
    const r = await billing.startPixPayment(account.id, "pro", account.email, "annual");
    expect(r.amountBRL).toBe(1470);
    mp.payments.get(r.paymentId)!.status = "approved";
    await billing.handleNotification("payment", r.paymentId);
    expect((await store.getSubscription(r.subscriptionId))!.currentPeriodEnd!.getTime()).toBe(clock.getTime() + 365 * DAY);
    expect((await billing.planFor(subject)).plan.id).toBe("pro");

    const other = await newAccount();
    const r2 = await billing.startPixPayment(other.account.id, "pro", other.account.email, "annual");
    Object.assign(mp.payments.get(r2.paymentId)!, { status: "approved", transaction_amount: PLANS.pro.priceBRL });
    expect((await billing.handleNotification("payment", r2.paymentId)).handled).toBe(false);
    expect((await billing.planFor(other.subject)).plan.id).toBe("free");
  });

  it("pix mensal e anual do mesmo plano são assinaturas separadas", async () => {
    const { account } = await newAccount();
    const m = await billing.startPixPayment(account.id, "pro", account.email, "monthly");
    const a = await billing.startPixPayment(account.id, "pro", account.email, "annual");
    expect(a.subscriptionId).not.toBe(m.subscriptionId);
    expect(m.amountBRL).toBe(147);
  });

  it("contas pagantes: ignora pendentes e períodos vencidos", async () => {
    const { account } = await newAccount();
    await billing.startCardCheckout(account.id, "pro", account.email); // pendente
    expect(await billing.payingAccountIds()).toEqual([]);
    const r = await billing.startPixPayment(account.id, "pro", account.email);
    mp.payments.get(r.paymentId)!.status = "approved";
    await billing.handleNotification("payment", r.paymentId);
    expect(await billing.payingAccountIds()).toEqual([account.id]);
    clock = new Date(clock.getTime() + 31 * DAY);
    expect(await billing.payingAccountIds()).toEqual([]);
  });
});

describe("monitoramento semanal só para o Pro", () => {
  it("sem contas pagantes, nenhum site entra na fila (nem consulta o banco)", async () => {
    const db = { from: () => { throw new Error("não deveria consultar"); } };
    expect(await dueSites(db as never, 10, new Date(), [])).toEqual([]);
  });

  it("filtra os sites pelas contas pagantes", async () => {
    const calls: unknown[][] = [];
    const chain = {
      select: () => chain,
      eq: () => chain,
      in: (...a: unknown[]) => (calls.push(a), chain),
      or: () => chain,
      order: () => chain,
      limit: async () => ({ data: [], error: null }),
    };
    await dueSites({ from: () => chain } as never, 10, new Date(), ["u1", "u2"]);
    expect(calls).toEqual([["user_id", ["u1", "u2"]]]);
  });
});

const issue = (id: string, severity: Severity, category: Issue["category"] = "onpage", n = 1): Issue => ({
  id, severity, category, title: id, description: "d", recommendation: "r",
  affectedUrls: Array.from({ length: n }, (_, k) => `https://ex.com/${id}/${k}`),
});
const report = (score: number, issues: Issue[]): AuditReport => ({
  url: "https://ex.com/", scannedAt: "2026-12-01T00:00:00.000Z", pagesCrawled: 5, score, categories: [], issues, engineVersion: 99,
});

describe("alerta de quebra de visibilidade em IA", () => {
  it("avisa quando um deploy bloqueia robôs de IA ou quebra o JSON-LD, mesmo sem queda de nota", () => {
    const c = compareAudits(report(80, []), report(79, [issue("ai-search-bots-blocked", "warning", "ai-search")]));
    expect(c.aiRegressions.map((i) => i.id)).toEqual(["ai-search-bots-blocked"]);
    expect(shouldAlert(c)).toBe(true);
    const email = buildAlertEmail({ siteUrl: "https://ex.com/", comparison: c, historyUrl: "https://app/x" });
    expect(email.subject).toMatch(/ChatGPT/);
    expect(email.text).toMatch(/Visibilidade em IAs/);
  });

  it("melhoria de IA (aviso leve) não dispara alerta", () => {
    const c = compareAudits(report(80, []), report(80, [issue("llms-txt-missing", "notice", "ai-search")]));
    expect(c.aiRegressions).toEqual([]);
    expect(shouldAlert(c)).toBe(false);
  });
});

describe("prévia grátis com prompt", () => {
  const withFix = (i: Issue): Issue => ({
    ...i,
    fix: {
      howTo: "faça assim",
      items: [{ label: "x", code: "<title>", kind: "html" }],
      moreItems: 0,
      prompts: [
        { target: "chat", label: "Chat", prompt: "prompt chat" },
        { target: "code-editor", label: "Editor", prompt: "prompt editor" },
      ],
    },
  });

  it("libera o prompt completo de 1 problema (editor de código primeiro) e tranca os outros", () => {
    const p = toFreePreview(report(60, [withFix(issue("a", "critical")), withFix(issue("b", "warning")), issue("c", "notice")]));
    const [a, b, c] = p.topIssues;
    expect(a.fix?.prompts.map((x) => x.target)).toEqual(["code-editor", "chat"]);
    expect(a.locked).toBeUndefined();
    expect(b).toMatchObject({ locked: true, promptCount: 2 });
    expect(b.fix).toBeUndefined();
    expect(JSON.stringify(b)).not.toContain("prompt editor");
    expect(c.locked).toBeUndefined();
  });

  it("o problema liberado aparece mesmo fora dos 3 primeiros", () => {
    const p = toFreePreview(report(60, [issue("a", "critical"), issue("b", "critical"), issue("c", "warning"), withFix(issue("d", "notice"))]));
    expect(p.topIssues.map((i) => i.id)).toEqual(["a", "b", "c", "d"]);
    expect(p.topIssues[3].fix).toBeDefined();
    expect(p.locked.issues).toBe(0);
  });

  it("marca onde o problema pesa: Google, IAs ou os dois", () => {
    expect(affectsOf({ category: "ai-search" })).toEqual(["ai"]);
    expect(affectsOf({ category: "structured-data" })).toEqual(["google", "ai"]);
    expect(affectsOf({ category: "onpage" })).toEqual(["google"]);
  });
});

describe("eventos", () => {
  it("sem banco, grava em memória e corta textos longos", async () => {
    await track("scan", { visitorId: "v".repeat(100), host: "ex.com", props: { score: 70 } });
    const e = memoryEvents().at(-1)!;
    expect(e).toMatchObject({ name: "scan", host: "ex.com", props: { score: 70 } });
    expect(e.visitorId).toHaveLength(64);
  });
});
