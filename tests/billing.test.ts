import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { CARD_GRACE_DAYS, createBilling, siteKey, usagePeriod, type Billing } from "@/lib/billing/billing";
import { PLANS } from "@/lib/billing/plans";
import { verifyMercadoPagoSignature } from "@/lib/billing/signature";
import { MemoryBillingStore } from "@/lib/billing/store-memory";
import { fakeMercadoPago } from "./billing-helpers";

const DAY = 24 * 3600_000;

describe("assinatura do webhook (x-signature)", () => {
  const secret = "segredo";
  const sign = (manifest: string) => createHmac("sha256", secret).update(manifest).digest("hex");

  it("aceita assinatura válida e põe data.id alfanumérico em minúsculas", () => {
    const v1 = sign("id:abc123;request-id:req-1;ts:1704908010;");
    const r = verifyMercadoPagoSignature({ xSignature: `ts=1704908010,v1=${v1}`, xRequestId: "req-1", dataId: "ABC123", secret });
    expect(r.ok).toBe(true);
  });
  it("recusa assinatura errada, header ausente ou malformado", () => {
    expect(verifyMercadoPagoSignature({ xSignature: "ts=1,v1=00", xRequestId: "r", dataId: "1", secret }).ok).toBe(false);
    expect(verifyMercadoPagoSignature({ xSignature: null, xRequestId: "r", dataId: "1", secret }).ok).toBe(false);
    expect(verifyMercadoPagoSignature({ xSignature: "lixo", xRequestId: "r", dataId: "1", secret }).ok).toBe(false);
  });
  it("omite partes ausentes do manifesto", () => {
    const v1 = sign("id:99;ts:10;");
    expect(verifyMercadoPagoSignature({ xSignature: `ts=10,v1=${v1}`, xRequestId: null, dataId: "99", secret }).ok).toBe(true);
  });
  it("recusa ts velho quando há janela anti-replay", () => {
    const v1 = sign("id:1;ts:1000;");
    const r = verifyMercadoPagoSignature({ xSignature: `ts=1000,v1=${v1}`, xRequestId: null, dataId: "1", secret, maxAgeMs: 60_000, now: 10_000_000 });
    expect(r).toEqual({ ok: false, reason: "ts fora da janela" });
  });
});

describe("utilitários de cota", () => {
  it("período é o mês em São Paulo", () => {
    // 01/01 02:00 UTC ainda é 31/12 em São Paulo
    expect(usagePeriod(new Date("2027-01-01T02:00:00Z"))).toBe("2026-12");
    expect(usagePeriod(new Date("2027-01-01T04:00:00Z"))).toBe("2027-01");
  });
  it("www e sem www contam como o mesmo site", () => {
    expect(siteKey(new URL("https://www.Exemplo.com.br/x"))).toBe("exemplo.com.br");
  });
});

describe("cobrança", () => {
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

  const req = (headers: Record<string, string> = {}) => new Request("https://app.test/api/audit", { headers });

  async function newAccount() {
    const { account, apiKey } = await billing.createAccount("Cliente@Exemplo.com");
    return { account, apiKey, subject: { kind: "account" as const, accountId: account.id } };
  }

  it("cria conta com chave e resolve pelo header Authorization", async () => {
    const { account, apiKey } = await newAccount();
    expect(account.email).toBe("cliente@exemplo.com");
    expect(apiKey).toMatch(/^hk_/);
    expect(await billing.resolveSubject(req({ authorization: `Bearer ${apiKey}` }))).toEqual({ kind: "account", accountId: account.id });
    await expect(billing.resolveSubject(req({ authorization: "Bearer hk_errada" }))).rejects.toThrow(/inválida/);
    await expect(billing.createAccount("cliente@exemplo.com")).rejects.toThrow(/já cadastrado/);
  });

  it("usuário logado vira conta com o mesmo id do login, sem chave", async () => {
    const session = { id: "11111111-1111-4111-8111-111111111111", email: "Logado@Exemplo.com" };
    expect(await billing.resolveSubject(req(), session)).toEqual({ kind: "account", accountId: session.id });
    const account = await billing.requireAccount(req(), session);
    expect(account).toMatchObject({ id: session.id, email: "logado@exemplo.com" });
    // chave de API opcional, gerada depois pelo próprio usuário
    const apiKey = await billing.rotateApiKey(account.id);
    expect(await billing.resolveSubject(req({ authorization: `Bearer ${apiKey}` }))).toEqual({ kind: "account", accountId: session.id });
    await expect(billing.requireAccount(req())).rejects.toMatchObject({ status: 401 });
  });

  it("visitante anônimo usa o plano Grátis por IP", async () => {
    const s = await billing.resolveSubject(req({ "x-forwarded-for": "200.1.2.3, 10.0.0.1" }));
    expect(s.kind).toBe("ip");
    const site = new URL("https://a.com");
    for (let i = 0; i < PLANS.free.limits.auditsPerMonth; i++) {
      expect((await billing.reserveAudit(s, site)).result.ok).toBe(true);
    }
    const blocked = await billing.reserveAudit(s, site);
    expect(blocked.result).toMatchObject({ ok: false, reason: "audits" });
  });

  it("limita sites diferentes por mês e devolve auditoria que falhou", async () => {
    const { subject } = await newAccount();
    const r1 = await billing.reserveAudit(subject, new URL("https://a.com"));
    expect(r1.result.ok).toBe(true);
    expect((await billing.reserveAudit(subject, new URL("https://b.com"))).result).toMatchObject({ ok: false, reason: "sites" });
    // auditoria de r1 falhou (ex.: domínio digitado errado): devolve auditoria e site
    await billing.refundAudit(r1);
    expect((await billing.status(subject)).usage).toMatchObject({ audits: 0, sites: 0 });
    expect((await billing.reserveAudit(subject, new URL("https://b.com"))).result.ok).toBe(true);
    // domínio que já estava na lista continua lá ao devolver
    const again = await billing.reserveAudit(subject, new URL("https://b.com"));
    await billing.refundAudit(again);
    expect((await billing.status(subject)).usage).toMatchObject({ audits: 1, sites: 1 });
  });

  it("cota zera no mês seguinte", async () => {
    const { subject } = await newAccount();
    for (let i = 0; i < PLANS.free.limits.auditsPerMonth; i++) await billing.reserveAudit(subject, new URL("https://a.com"));
    expect((await billing.reserveAudit(subject, new URL("https://a.com"))).result.ok).toBe(false);
    clock = new Date("2027-01-05T15:00:00Z");
    expect((await billing.reserveAudit(subject, new URL("https://a.com"))).result.ok).toBe(true);
  });

  it("cartão: checkout → autorizada vira Pro → cobrança renova → cancelada mantém até o fim", async () => {
    const { account, subject } = await newAccount();
    const { checkoutUrl, subscriptionId } = await billing.startCardCheckout(account.id, "pro", account.email);
    expect(checkoutUrl).toContain("mercadopago");
    const pre = [...mp.preapprovals.values()][0];
    expect(pre.auto_recurring?.transaction_amount).toBe(PLANS.pro.priceBRL);
    expect(pre.external_reference).toBe(`hedoseo-sub:${subscriptionId}`);

    // ainda pendente: segue Grátis
    await billing.handleNotification("subscription_preapproval", pre.id);
    expect((await billing.planFor(subject)).plan.id).toBe("free");

    // cliente autorizou o cartão
    pre.status = "authorized";
    pre.next_payment_date = "2026-12-10T16:00:00Z";
    await billing.handleNotification("subscription_preapproval", pre.id);
    const st = await billing.status(subject);
    expect(st.plan.id).toBe("pro");
    expect(st.plan.limits.maxPagesPerAudit).toBe(PLANS.pro.limits.maxPagesPerAudit);

    // cobrança mensal processada: próxima data anda um mês
    pre.next_payment_date = "2027-01-10T16:00:00Z";
    const apId = String(mp.nextId());
    const payId = mp.nextId();
    mp.authorized.set(apId, {
      id: Number(apId), preapproval_id: pre.id, status: "processed", transaction_amount: 79, currency_id: "BRL",
      payment: { id: payId, status: "approved" },
    });
    await billing.handleNotification("subscription_authorized_payment", apId);
    const end = (await store.getSubscription(subscriptionId))!.currentPeriodEnd!;
    expect(end.toISOString()).toBe(new Date(Date.parse("2027-01-10T16:00:00Z") + CARD_GRACE_DAYS * DAY).toISOString());

    // cancelou: continua Pro até o fim do período, depois volta ao Grátis
    await billing.cancel(account.id, subscriptionId);
    expect(pre.status).toBe("cancelled");
    expect((await billing.planFor(subject)).plan.id).toBe("pro");
    clock = new Date(end.getTime() + 1000);
    expect((await billing.planFor(subject)).plan.id).toBe("free");
  });

  it("pix: aprovado libera 30 dias, webhook repetido não estende duas vezes, segundo pix soma", async () => {
    const { account, subject } = await newAccount();
    const r = await billing.startPixPayment(account.id, "agency", account.email);
    expect(r.pix.qrCode).toBeTruthy();
    expect(r.amountBRL).toBe(PLANS.agency.priceBRL);

    await billing.handleNotification("payment", r.paymentId); // ainda pendente
    expect((await billing.planFor(subject)).plan.id).toBe("free");

    mp.payments.get(r.paymentId)!.status = "approved";
    await billing.handleNotification("payment", r.paymentId);
    await billing.handleNotification("payment", r.paymentId); // repetido
    const sub = (await store.getSubscription(r.subscriptionId))!;
    expect(sub.currentPeriodEnd!.getTime()).toBe(clock.getTime() + 30 * DAY);
    expect((await billing.planFor(subject)).plan.id).toBe("agency");

    // renovação antecipada: soma ao fim atual e reaproveita a mesma assinatura
    const r2 = await billing.startPixPayment(account.id, "agency", account.email);
    expect(r2.subscriptionId).toBe(r.subscriptionId);
    mp.payments.get(r2.paymentId)!.status = "approved";
    await billing.handleNotification("payment", r2.paymentId);
    expect((await store.getSubscription(r.subscriptionId))!.currentPeriodEnd!.getTime()).toBe(clock.getTime() + 60 * DAY);
  });

  it("starter: plano de entrada libera correções, 1 site e auditorias sem teto prático", async () => {
    const { account, subject } = await newAccount();
    const r = await billing.startPixPayment(account.id, "starter", account.email);
    expect(r.amountBRL).toBe(49);
    mp.payments.get(r.paymentId)!.status = "approved";
    await billing.handleNotification("payment", r.paymentId);
    const { plan } = await billing.planFor(subject);
    expect(plan.id).toBe("starter");
    expect(plan.limits.weeklyReaudit).toBe(true);
    expect(PLANS.free.limits.weeklyReaudit).toBe(false);
    for (let i = 0; i < 30; i++) expect((await billing.reserveAudit(subject, new URL("https://a.com"))).result.ok).toBe(true);
    expect((await billing.reserveAudit(subject, new URL("https://b.com"))).result).toMatchObject({ ok: false, reason: "sites" });
  });

  it("anual no pix: cobra o ano à vista e libera 365 dias; pix mensal não libera o ano", async () => {
    const { account, subject } = await newAccount();
    const r = await billing.startPixPayment(account.id, "pro", account.email, "year");
    expect(r.amountBRL).toBe(990);
    // pagou só o valor mensal numa cobrança anual: não libera
    Object.assign(mp.payments.get(r.paymentId)!, { status: "approved", transaction_amount: 127 });
    expect((await billing.handleNotification("payment", r.paymentId)).handled).toBe(false);
    expect((await billing.planFor(subject)).plan.id).toBe("free");

    const r2 = await billing.startPixPayment(account.id, "pro", account.email, "year");
    expect(r2.subscriptionId).toBe(r.subscriptionId);
    mp.payments.get(r2.paymentId)!.status = "approved";
    await billing.handleNotification("payment", r2.paymentId);
    const sub = (await store.getSubscription(r2.subscriptionId))!;
    expect(sub.interval).toBe("year");
    expect(sub.currentPeriodEnd!.getTime()).toBe(clock.getTime() + 365 * DAY);

    // o mensal do mesmo plano é outra assinatura
    const m = await billing.startPixPayment(account.id, "pro", account.email);
    expect(m.subscriptionId).not.toBe(r.subscriptionId);
    expect(m.amountBRL).toBe(127);
  });

  it("anual no cartão: preapproval de 12 em 12 meses com o preço do ano", async () => {
    const { account } = await newAccount();
    const { subscriptionId } = await billing.startCardCheckout(account.id, "starter", account.email, "year");
    const pre = [...mp.preapprovals.values()].at(-1)!;
    expect(pre.auto_recurring).toMatchObject({ transaction_amount: 390, frequency: 12, frequency_type: "months" });
    expect((await store.getSubscription(subscriptionId))!.interval).toBe("year");
  });

  it("plano sem ciclo anual recusa o pedido", async () => {
    const { account } = await newAccount();
    await expect(billing.startPixPayment(account.id, "agency", account.email, "year")).rejects.toMatchObject({ status: 400 });
    await expect(billing.startCardCheckout(account.id, "agency", account.email, "year")).rejects.toMatchObject({ status: 400 });
  });

  it("pix com valor menor que o plano não libera acesso", async () => {
    const { account, subject } = await newAccount();
    const r = await billing.startPixPayment(account.id, "agency", account.email);
    Object.assign(mp.payments.get(r.paymentId)!, { status: "approved", transaction_amount: 1 });
    const res = await billing.handleNotification("payment", r.paymentId);
    expect(res.handled).toBe(false);
    expect((await billing.planFor(subject)).plan.id).toBe("free");
  });

  it("escolhe o melhor plano quando há duas assinaturas ativas", async () => {
    const { account, subject } = await newAccount();
    for (const plan of ["pro", "agency"] as const) {
      const r = await billing.startPixPayment(account.id, plan, account.email);
      mp.payments.get(r.paymentId)!.status = "approved";
      await billing.handleNotification("payment", r.paymentId);
    }
    expect((await billing.planFor(subject)).plan.id).toBe("agency");
  });

  it("ignora notificações desconhecidas e não deixa cancelar assinatura alheia", async () => {
    expect((await billing.handleNotification("merchant_order", "1")).handled).toBe(false);
    const a = await newAccount();
    const { subscriptionId } = await billing.startCardCheckout(a.account.id, "pro", a.account.email);
    const other = await billing.createAccount("outro@x.com");
    await expect(billing.cancel(other.account.id, subscriptionId)).rejects.toThrow(/não encontrada/);
  });

  it("sem access token, checkout responde 503", async () => {
    const b = createBilling({ store, mp: null, config: { appUrl: "x", ipSalt: "s" } });
    const { account } = await b.createAccount("z@z.com");
    await expect(b.startPixPayment(account.id, "pro", account.email)).rejects.toMatchObject({ status: 503 });
  });
});

describe("chave de liga/desliga do Pix", () => {
  it("fica ligado por padrão e só desliga com PIX_ENABLED=false", async () => {
    const { pixEnabled } = await import("@/lib/billing/plans");
    expect(pixEnabled({})).toBe(true);
    expect(pixEnabled({ PIX_ENABLED: "true" })).toBe(true);
    expect(pixEnabled({ PIX_ENABLED: "false" })).toBe(false);
    expect(pixEnabled({ PIX_ENABLED: " FALSE " })).toBe(false);
  });
});
