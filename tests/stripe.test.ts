import { readFileSync } from "node:fs";
import Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/billing/session", () => ({ getSessionUser: async () => null }));
import { POST as webhook } from "@/app/api/webhooks/stripe/route";
import { POST as checkoutRoute } from "@/app/api/billing/stripe/checkout/route";
import { setBillingForTests } from "@/lib/billing";
import { CARD_GRACE_DAYS, createBilling, type Billing } from "@/lib/billing/billing";
import { PAID_PLAN_IDS } from "@/lib/billing/plans";
import { annualSavingUsd, PRICES_USD } from "@/lib/billing/prices-usd";
import { isStripeConfigured, parseStripeEvent, setStripeForTests } from "@/lib/billing/stripe";
import { createStripeCheckoutSession, createStripePortalSession } from "@/lib/billing/stripe-sessions";
import { MemoryBillingStore } from "@/lib/billing/store-memory";

const DAY = 24 * 3600_000;
const T0 = new Date("2026-12-04T12:00:00Z");
const SECRET = "whsec_teste";
const ACC = "11111111-1111-4111-8111-111111111111";
const stripe = new Stripe("sk_test_x");

const PRICE_ENV: Record<string, string> = {
  STRIPE_PRICE_STARTER_MONTHLY: "price_s_m",
  STRIPE_PRICE_STARTER_ANNUAL: "price_s_y",
  STRIPE_PRICE_PRO_MONTHLY: "price_p_m",
  STRIPE_PRICE_PRO_ANNUAL: "price_p_y",
  STRIPE_PRICE_AGENCY_MONTHLY: "price_a_m",
  STRIPE_PRICE_AGENCY_ANNUAL: "price_a_y",
};

function setEnv(on: boolean) {
  const vars = { STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: SECRET, ...PRICE_ENV };
  for (const [k, v] of Object.entries(vars)) {
    if (on) process.env[k] = v;
    else delete process.env[k];
  }
}

let store: MemoryBillingStore;
let billing: Billing;
beforeEach(() => {
  setEnv(true);
  store = new MemoryBillingStore();
  billing = createBilling({ store, mp: null, config: { appUrl: "x", ipSalt: "s" }, now: () => T0 });
  setBillingForTests(billing);
});
afterEach(() => {
  setBillingForTests(null);
  setStripeForTests(null);
  setEnv(false);
});

/** Evento assinado de verdade, no formato que o Stripe manda. */
function signed(type: string, object: unknown, id: string, secret = SECRET) {
  const body = JSON.stringify({ id, object: "event", type, data: { object } });
  const header = stripe.webhooks.generateTestHeaderString({ payload: body, secret });
  return new Request("http://x/api/webhooks/stripe", { method: "POST", body, headers: { "stripe-signature": header } });
}

const completed = (extra: Record<string, unknown> = {}) => ({
  mode: "subscription",
  payment_status: "paid",
  client_reference_id: ACC,
  customer_details: { email: "Ana@Exemplo.com" },
  customer: "cus_1",
  subscription: "sub_1",
  metadata: { plan: "pro", interval: "month", account_id: ACC },
  ...extra,
});
const subscription = (extra: Record<string, unknown> = {}, periodEnd = Math.floor(T0.getTime() / 1000) + 30 * 86400) => ({
  id: "sub_1",
  customer: "cus_1",
  status: "active",
  cancel_at_period_end: false,
  metadata: { plan: "pro", interval: "month", account_id: ACC },
  items: { data: [{ price: { id: "price_p_m" }, current_period_end: periodEnd }] },
  ...extra,
});
const planOf = async (accountId: string) => billing.planFor({ kind: "account", accountId });

describe("webhook do Stripe: assinatura", () => {
  it("sem STRIPE_WEBHOOK_SECRET responde 503", async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
    const res = await webhook(signed("checkout.session.completed", completed(), "evt_1"));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("Stripe não configurado");
  });
  it("recusa assinatura errada, de outro segredo e ausente", async () => {
    await store.ensureAccount(ACC, "ana@exemplo.com");
    expect((await webhook(signed("checkout.session.completed", completed(), "evt_1", "whsec_outro"))).status).toBe(400);
    const noHeader = new Request("http://x", { method: "POST", body: "{}" });
    expect((await webhook(noHeader)).status).toBe(400);
    expect((await planOf(ACC)).plan.id).toBe("free");
  });
  it("aceita assinatura válida", async () => {
    await store.ensureAccount(ACC, "ana@exemplo.com");
    expect((await webhook(signed("checkout.session.completed", completed(), "evt_1"))).status).toBe(200);
  });
});

describe("webhook do Stripe: plano", () => {
  it("libera o plano pelo id do usuário (client_reference_id)", async () => {
    await store.ensureAccount(ACC, "outro@exemplo.com");
    await webhook(signed("checkout.session.completed", completed(), "evt_1"));
    const { plan, subscription: sub } = await planOf(ACC);
    expect(plan.id).toBe("pro");
    expect(sub!.currentPeriodEnd!.getTime()).toBe(T0.getTime() + (30 + CARD_GRACE_DAYS) * DAY);
    expect(sub!.mpPreapprovalId).toBe("stripe:sub_1");
  });

  it("cai no e-mail quando não há client_reference_id", async () => {
    await store.ensureAccount(ACC, "ana@exemplo.com");
    await webhook(signed("checkout.session.completed", completed({ client_reference_id: null, metadata: { plan: "starter", interval: "year" } }), "evt_1"));
    expect((await planOf(ACC)).plan.id).toBe("starter");
  });

  it("pagamento sem conta fica guardado e entra no primeiro login", async () => {
    const res = await webhook(signed("checkout.session.completed", completed({ client_reference_id: null }), "evt_1"));
    expect((await res.json()).detail).toMatch(/primeiro login/);
    const subject = await billing.resolveSubject(new Request("http://x"), { id: ACC, email: "ANA@exemplo.com" });
    expect((await billing.planFor(subject)).plan.id).toBe("pro");
  });

  it("é idempotente por id de evento", async () => {
    await store.ensureAccount(ACC, "ana@exemplo.com");
    await webhook(signed("checkout.session.completed", completed(), "evt_1"));
    const first = (await planOf(ACC)).subscription!.currentPeriodEnd!.getTime();
    const again = await (await webhook(signed("checkout.session.completed", completed(), "evt_1"))).json();
    expect(again.detail).toMatch(/repetido/);
    expect((await store.listSubscriptions(ACC))).toHaveLength(1);
    expect((await planOf(ACC)).subscription!.currentPeriodEnd!.getTime()).toBe(first);
  });

  it("renovação (subscription.updated) estende até o fim do período", async () => {
    await store.ensureAccount(ACC, "ana@exemplo.com");
    await webhook(signed("checkout.session.completed", completed(), "evt_1"));
    const end = Math.floor(T0.getTime() / 1000) + 60 * 86400;
    await webhook(signed("customer.subscription.updated", subscription({}, end), "evt_2"));
    const sub = (await planOf(ACC)).subscription!;
    expect(sub.currentPeriodEnd!.getTime()).toBe(end * 1000 + CARD_GRACE_DAYS * DAY);
    expect(sub.status).toBe("active");
  });

  it("troca de plano no portal vale pelo Price", async () => {
    await store.ensureAccount(ACC, "ana@exemplo.com");
    await webhook(signed("checkout.session.completed", completed(), "evt_1"));
    await webhook(signed("customer.subscription.updated", subscription({ items: { data: [{ price: { id: "price_a_y" }, current_period_end: Math.floor(T0.getTime() / 1000) + 365 * 86400 }] } }), "evt_2"));
    expect((await planOf(ACC)).plan.id).toBe("agency");
  });

  it("cancelar a renovação mantém o acesso até o fim do período", async () => {
    await store.ensureAccount(ACC, "ana@exemplo.com");
    await webhook(signed("checkout.session.completed", completed(), "evt_1"));
    const end = Math.floor(T0.getTime() / 1000) + 20 * 86400;
    await webhook(signed("customer.subscription.updated", subscription({ cancel_at_period_end: true }, end), "evt_2"));
    const { plan, subscription: sub } = await planOf(ACC);
    expect(plan.id).toBe("pro");
    expect(sub!.status).toBe("cancelled");
    expect(sub!.currentPeriodEnd!.getTime()).toBe(Math.max(end * 1000, T0.getTime() + (30 + CARD_GRACE_DAYS) * DAY));
  });

  it("subscription.deleted tira o acesso na hora", async () => {
    await store.ensureAccount(ACC, "ana@exemplo.com");
    await webhook(signed("checkout.session.completed", completed(), "evt_1"));
    await webhook(signed("customer.subscription.deleted", subscription({ status: "canceled" }), "evt_2"));
    expect((await planOf(ACC)).plan.id).toBe("free");
  });

  it("evento atrasado depois do deleted não reativa a assinatura", async () => {
    await store.ensureAccount(ACC, "ana@exemplo.com");
    await webhook(signed("checkout.session.completed", completed(), "evt_1"));
    await webhook(signed("customer.subscription.deleted", subscription({ status: "canceled" }), "evt_2"));
    const end = Math.floor(T0.getTime() / 1000) + 30 * 86400;
    const late = await (await webhook(signed("customer.subscription.updated", subscription({}, end), "evt_0"))).json();
    expect(late.detail).toMatch(/já encerrada/);
    await webhook(signed("checkout.session.completed", completed(), "evt_00"));
    expect((await planOf(ACC)).plan.id).toBe("free");
  });

  it("ignora eventos que não são assinatura paga", async () => {
    await store.ensureAccount(ACC, "ana@exemplo.com");
    await webhook(signed("checkout.session.completed", completed({ payment_status: "unpaid" }), "evt_1"));
    await webhook(signed("invoice.paid", {}, "evt_2"));
    expect((await planOf(ACC)).plan.id).toBe("free");
  });

  it("assinatura de outra conta não é tocada", async () => {
    const other = "22222222-2222-4222-8222-222222222222";
    await store.ensureAccount(ACC, "ana@exemplo.com");
    await store.ensureAccount(other, "bia@exemplo.com");
    await webhook(signed("checkout.session.completed", completed(), "evt_1"));
    await webhook(signed("customer.subscription.deleted", subscription({ metadata: { account_id: other } }), "evt_2"));
    // o evento aponta para outra conta: a assinatura de ACC continua valendo
    expect((await planOf(ACC)).plan.id).toBe("pro");
    expect((await planOf(other)).plan.id).toBe("free");
  });
});

describe("leitura do evento", () => {
  it("ignora client_reference_id que não é uuid", () => {
    const ev = parseStripeEvent({ id: "e", type: "checkout.session.completed", data: { object: completed({ client_reference_id: "abc" }) } })!;
    expect(ev.accountId).toBe(ACC); // cai no metadata.account_id
    const ev2 = parseStripeEvent({ id: "e", type: "checkout.session.completed", data: { object: completed({ client_reference_id: "abc", metadata: {} }) } })!;
    expect(ev2.accountId).toBeNull();
  });
  it("lê o fim do período na assinatura quando não está no item", () => {
    const ev = parseStripeEvent({ id: "e", type: "customer.subscription.updated", data: { object: { id: "sub_9", status: "active", current_period_end: 1800000000, items: { data: [{ price: { id: "price_s_m" } }] } } } })!;
    expect(ev.periodEnd!.getTime()).toBe(1800000000_000);
    expect(ev.plan).toBe("starter");
  });
});

describe("checkout e portal", () => {
  const fake = (calls: unknown[]) =>
    ({
      checkout: { sessions: { create: async (p: unknown) => (calls.push(p), { id: "cs_1", url: "https://checkout.stripe.com/c/cs_1" }) } },
      subscriptions: { retrieve: async () => ({ customer: "cus_9" }) },
      billingPortal: { sessions: { create: async (p: unknown) => (calls.push(p), { url: "https://billing.stripe.com/p/s" }) } },
    }) as unknown as Stripe;

  it("cria a sessão de assinatura com o usuário e o Price certos", async () => {
    const calls: Record<string, unknown>[] = [];
    const r = await createStripeCheckoutSession({ plan: "pro", interval: "year", accountId: ACC, email: "ana@exemplo.com", baseUrl: "https://app.test" }, fake(calls));
    expect(r.url).toMatch(/^https:\/\/checkout\.stripe\.com/);
    expect(calls[0]).toMatchObject({
      mode: "subscription",
      client_reference_id: ACC,
      customer_email: "ana@exemplo.com",
      line_items: [{ price: "price_p_y", quantity: 1 }],
      subscription_data: { metadata: { plan: "pro", interval: "year", account_id: ACC } },
      cancel_url: "https://app.test/en/pricing",
    });
  });
  it("abre o portal para o cliente da assinatura", async () => {
    const calls: Record<string, unknown>[] = [];
    const r = await createStripePortalSession({ stripeSubscriptionId: "sub_1", returnUrl: "https://app.test/en/dashboard" }, fake(calls));
    expect(r.url).toMatch(/billing\.stripe\.com/);
    expect(calls[0]).toMatchObject({ customer: "cus_9", return_url: "https://app.test/en/dashboard" });
  });
  it("rota de checkout responde 503 sem Stripe configurado", async () => {
    setEnv(false);
    expect(isStripeConfigured()).toBe(false);
    const res = await checkoutRoute(new Request("http://x", { method: "POST", body: JSON.stringify({ plan: "pro" }) }));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("Stripe não configurado");
  });
  it("cancelar assinatura do Stripe pela rota antiga manda para o portal", async () => {
    await store.ensureAccount(ACC, "ana@exemplo.com");
    await webhook(signed("checkout.session.completed", completed(), "evt_1"));
    const sub = (await store.listSubscriptions(ACC))[0];
    await expect(billing.cancel(ACC, sub.id)).rejects.toMatchObject({ status: 409 });
    expect((await billing.findStripeSubscription(ACC))?.stripeSubscriptionId).toBe("sub_1");
  });
});

describe("preços em dólar", () => {
  it("o anual sempre sai mais barato que 12 mensalidades", () => {
    for (const p of PAID_PLAN_IDS) {
      expect(PRICES_USD[p].year).toBeLessThan(PRICES_USD[p].month * 12);
      expect(annualSavingUsd(p)).toBeGreaterThan(0);
    }
  });
  it("a home em inglês mostra os mesmos preços da configuração", () => {
    const html = readFileSync("public/landing-en.html", "utf8");
    for (const p of PAID_PLAN_IDS) {
      const { month, year } = PRICES_USD[p];
      const m = html.match(new RegExp(`${p}: \\{ month: \\['\\$([\\d.]+)'.*?year: \\['\\$([\\d.]+)', '/mo', '\\$(\\d+) billed once a year`))!;
      expect(m, p).toBeTruthy();
      expect(Number(m[1])).toBe(month);
      expect(Number(m[3])).toBe(year);
      expect(Number(m[2])).toBeCloseTo(year / 12, 2);
      expect(html).toContain(`<b data-price>$${month}</b>`);
    }
  });
});
