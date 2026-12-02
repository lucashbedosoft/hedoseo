import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createBilling } from "@/lib/billing/billing";
import { parseKiwifyEvent, verifyKiwifySignature } from "@/lib/billing/kiwify";
import { kiwifyCheckoutUrl } from "@/lib/billing/plans";
import { MemoryBillingStore } from "@/lib/billing/store-memory";

const DAY = 24 * 3600_000;

describe("assinatura do webhook da Kiwify", () => {
  const token = "kiwify-token-de-teste";
  const body = '{"order_id":"9b1c2d3e-0000-4000-8000-000000000001","order_status":"paid","webhook_event_type":"order_approved"}';

  it("bate com o exemplo da documentação", () => {
    expect(verifyKiwifySignature(body, "bf18f352a4f981b91dfa3f6d8742a81080ab8c86", token)).toBe(true);
  });
  it("recusa assinatura errada, ausente ou de outro corpo", () => {
    expect(verifyKiwifySignature(body, "0".repeat(40), token)).toBe(false);
    expect(verifyKiwifySignature(body, null, token)).toBe(false);
    expect(verifyKiwifySignature(body, "lixo", token)).toBe(false);
    const sig = createHmac("sha1", token).update(body).digest("hex");
    expect(verifyKiwifySignature(body + " ", sig, token)).toBe(false);
  });
});

describe("leitura do evento", () => {
  it("reconhece plano e ciclo pelo nome do plano da assinatura", () => {
    const ev = parseKiwifyEvent({
      order_id: "o1",
      order_status: "paid",
      webhook_event_type: "order_approved",
      payment_method: "credit_card",
      subscription_id: "s1",
      Customer: { email: "Cliente@Exemplo.com" },
      Subscription: { id: "s1", next_payment: "2027-01-02T12:00:00.000Z", plan: { name: "Hedoseo Agência Anual", frequency: "annually" } },
    })!;
    expect(ev).toMatchObject({ kind: "paid", plan: "agency", interval: "year", method: "card", email: "cliente@exemplo.com", subscriptionId: "s1", amountBRL: 1990 });
  });
  it("reconhece pelo código do link de checkout", () => {
    const ev = parseKiwifyEvent({ order_id: "o2", order_status: "paid", webhook_event_type: "order_approved", Product: { checkout_link: "2xZqE2c" } })!;
    expect(ev).toMatchObject({ plan: "starter", interval: "year", method: "pix" });
  });
  it("reconhece pelo valor, em centavos ou reais", () => {
    expect(parseKiwifyEvent({ order_id: "o3", order_status: "paid", Commissions: { charge_amount: 12700 } })).toMatchObject({ plan: "pro", interval: "month", kind: "paid" });
    expect(parseKiwifyEvent({ order_id: "o4", order_status: "paid", Commissions: { product_base_price: "990" } })).toMatchObject({ plan: "pro", interval: "year" });
  });
  it("mapeia os tipos de evento", () => {
    const k = (webhook_event_type: string, order_status = "") => parseKiwifyEvent({ order_id: "x", webhook_event_type, order_status })!.kind;
    expect(k("subscription_renewed", "paid")).toBe("paid");
    expect(k("order_refunded", "refunded")).toBe("refunded");
    expect(k("chargeback", "chargedback")).toBe("chargeback");
    expect(k("subscription_canceled")).toBe("canceled");
    expect(k("pix_created", "waiting_payment")).toBe("ignored");
    expect(k("order_rejected", "refused")).toBe("ignored");
    expect(parseKiwifyEvent({ order_status: "paid" })).toBeNull();
  });
});

describe("liberação do plano", () => {
  const T0 = new Date("2026-12-02T12:00:00Z");
  function setup() {
    const store = new MemoryBillingStore();
    const billing = createBilling({ store, mp: null, config: { appUrl: "x", ipSalt: "s" }, now: () => T0 });
    return { store, billing };
  }
  const paid = (extra: Record<string, unknown> = {}) =>
    parseKiwifyEvent({
      order_id: "ord-1",
      order_status: "paid",
      webhook_event_type: "order_approved",
      payment_method: "pix",
      Customer: { email: "ana@exemplo.com" },
      Subscription: { id: "sub-1", plan: { name: "Pro Mensal", frequency: "monthly" } },
      subscription_id: "sub-1",
      ...extra,
    })!;

  it("libera na hora para quem já tem conta e não aplica duas vezes", async () => {
    const { store, billing } = setup();
    const acc = await store.ensureAccount("11111111-1111-1111-1111-111111111111", "ana@exemplo.com");
    const r = await billing.handleKiwifyEvent(paid(), {});
    expect(r.handled).toBe(true);
    const { plan, subscription } = await billing.planFor({ kind: "account", accountId: acc.id });
    expect(plan.id).toBe("pro");
    expect(subscription!.currentPeriodEnd!.getTime()).toBe(T0.getTime() + 30 * DAY);
    const again = await billing.handleKiwifyEvent(paid(), {});
    expect(again.detail).toMatch(/repetido/);
    const s2 = (await billing.planFor({ kind: "account", accountId: acc.id })).subscription!;
    expect(s2.currentPeriodEnd!.getTime()).toBe(T0.getTime() + 30 * DAY);
  });

  it("renovação estende o mesmo plano até a próxima cobrança", async () => {
    const { store, billing } = setup();
    const acc = await store.ensureAccount("11111111-1111-1111-1111-111111111111", "ana@exemplo.com");
    await billing.handleKiwifyEvent(paid(), {});
    await billing.handleKiwifyEvent(
      paid({ order_id: "ord-2", webhook_event_type: "subscription_renewed", Subscription: { id: "sub-1", next_payment: "2027-03-01T00:00:00Z", plan: { name: "Pro Mensal", frequency: "monthly" } } }),
      {},
    );
    const subs = await store.listSubscriptions(acc.id);
    expect(subs).toHaveLength(1);
    expect(subs[0].currentPeriodEnd!.toISOString()).toBe("2027-03-04T00:00:00.000Z");
  });

  it("compra sem conta fica guardada e entra no primeiro login", async () => {
    const { billing } = setup();
    const r = await billing.handleKiwifyEvent(paid(), {});
    expect(r.detail).toMatch(/primeiro login/);
    const subject = await billing.resolveSubject(new Request("http://x"), { id: "22222222-2222-2222-2222-222222222222", email: "Ana@Exemplo.com" });
    expect((await billing.planFor(subject)).plan.id).toBe("pro");
  });

  it("reembolso e chargeback tiram o acesso; cancelamento mantém até o fim do período", async () => {
    const { store, billing } = setup();
    const acc = await store.ensureAccount("11111111-1111-1111-1111-111111111111", "ana@exemplo.com");
    await billing.handleKiwifyEvent(paid(), {});
    await billing.handleKiwifyEvent(paid({ webhook_event_type: "subscription_canceled", order_status: "paid" }), {});
    let st = await billing.planFor({ kind: "account", accountId: acc.id });
    expect(st.plan.id).toBe("pro");
    expect(st.subscription!.status).toBe("cancelled");
    await billing.handleKiwifyEvent(paid({ webhook_event_type: "order_refunded", order_status: "refunded" }), {});
    st = await billing.planFor({ kind: "account", accountId: acc.id });
    expect(st.plan.id).toBe("free");
  });
});

describe("links de checkout", () => {
  it("anexa o e-mail de quem está logado", () => {
    expect(kiwifyCheckoutUrl("agency", "year")).toBe("https://pay.kiwify.com.br/deofi3Y");
    expect(kiwifyCheckoutUrl("starter", "month", "a+b@x.com")).toBe("https://pay.kiwify.com.br/0b2QuaB?email=a%2Bb%40x.com");
  });
});
