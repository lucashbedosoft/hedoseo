import { createHmac, timingSafeEqual } from "node:crypto";
import { KIWIFY_CHECKOUT, PAID_PLAN_IDS, priceFor, type BillingInterval, type PaidPlanId } from "./plans";
import type { PaymentMethod } from "./types";

/**
 * Webhook de vendas da Kiwify (docs.kiwify.com.br/api-reference/webhooks).
 *
 * A Kiwify acrescenta `?signature=<hex>` à URL: HMAC-SHA1 do corpo CRU com o token do webhook.
 * O token nunca vem na requisição; é ele que fica em KIWIFY_WEBHOOK_TOKEN.
 */
export function verifyKiwifySignature(rawBody: string, signature: string | null, token: string): boolean {
  if (!signature || !/^[0-9a-f]{40}$/i.test(signature)) return false;
  const expected = createHmac("sha1", token).update(rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(signature.toLowerCase(), "hex"));
}

/** O que o evento faz com o plano da conta. */
export type KiwifyKind = "paid" | "refunded" | "chargeback" | "canceled" | "ignored";

export interface KiwifyEvent {
  orderId: string;
  /** webhook_event_type (ou order_status, se vier sem tipo): junto com orderId, evita processar duas vezes */
  eventType: string;
  kind: KiwifyKind;
  email: string | null;
  plan: PaidPlanId | null;
  interval: BillingInterval | null;
  method: PaymentMethod;
  /** id da assinatura na Kiwify (o mesmo em todas as renovações); null em venda avulsa */
  subscriptionId: string | null;
  amountBRL: number | null;
  /** data da próxima cobrança, quando a Kiwify manda */
  nextPayment: Date | null;
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);
/** A Kiwify não documenta a caixa dos blocos (Customer, Product...): aceita as duas. */
const pick = (o: Obj, key: string): Obj => obj(o[key] ?? o[key.toLowerCase()] ?? o[key[0].toLowerCase() + key.slice(1)]);

function kindOf(eventType: string, orderStatus: string): KiwifyKind {
  switch (eventType) {
    case "order_approved":
    case "subscription_renewed":
      return orderStatus && orderStatus !== "paid" ? "ignored" : "paid";
    case "order_refunded":
      return "refunded";
    case "chargeback":
      return "chargeback";
    case "subscription_canceled":
      return "canceled";
  }
  if (eventType) return "ignored";
  // Sem tipo: decide pelo status do pedido.
  if (orderStatus === "paid") return "paid";
  if (orderStatus === "refunded") return "refunded";
  if (orderStatus === "chargedback") return "chargeback";
  return "ignored";
}

/** Código do fim de cada link de checkout -> plano e ciclo. */
const LINK_CODES: { code: string; plan: PaidPlanId; interval: BillingInterval }[] = PAID_PLAN_IDS.flatMap((plan) =>
  (["month", "year"] as const).map((interval) => ({
    code: KIWIFY_CHECKOUT[plan][interval].split("/").pop()!,
    plan,
    interval,
  })),
);

function planFromName(name: string): PaidPlanId | null {
  const n = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (/\bagencia\b|\bagency\b/.test(n)) return "agency";
  if (/\bstarter\b/.test(n)) return "starter";
  if (/\bpro\b/.test(n)) return "pro";
  return null;
}

function intervalFromText(s: string): BillingInterval | null {
  const n = s.toLowerCase();
  if (/annual|anual|yearly|\bano\b|12 meses/.test(n)) return "year";
  if (/monthly|mensal|\bmes\b|\bmês\b/.test(n)) return "month";
  return null;
}

/** Valor -> plano e ciclo pela tabela de preços. Aceita reais ou centavos. */
function fromAmount(values: number[]): { plan: PaidPlanId; interval: BillingInterval; amountBRL: number } | null {
  for (const raw of values) {
    for (const v of [raw, raw / 100]) {
      for (const plan of PAID_PLAN_IDS) {
        for (const interval of ["month", "year"] as const) {
          const price = priceFor(plan, interval);
          if (price !== null && Math.abs(price - v) < 0.005) return { plan, interval, amountBRL: price };
        }
      }
    }
  }
  return null;
}

/**
 * Lê o corpo do webhook. Os blocos Customer, Product e Commissions não estão na documentação
 * dos webhooks, então tudo é lido com cuidado e o plano sai da primeira pista que bater:
 * código do link de checkout, nome do plano ou produto, e por fim o valor pago.
 */
export function parseKiwifyEvent(payload: unknown): KiwifyEvent | null {
  const p = obj(payload);
  const orderId = str(p.order_id) ?? str(p.id);
  if (!orderId) return null;
  const orderStatus = str(p.order_status) ?? "";
  const eventType = str(p.webhook_event_type) ?? orderStatus;
  if (!eventType) return null;

  const customer = pick(p, "Customer");
  const product = pick(p, "Product");
  const subscription = pick(p, "Subscription");
  const subPlan = obj(subscription.plan);
  const commissions = pick(p, "Commissions");

  const email = (str(customer.email) ?? str(p.email) ?? null)?.toLowerCase() ?? null;

  let plan: PaidPlanId | null = null;
  let interval: BillingInterval | null = null;

  // 1) código do link (aparece em checkout_link, product_id curto etc.)
  const raw = JSON.stringify(payload);
  const byLink = LINK_CODES.find((l) => raw.includes(l.code));
  if (byLink) ({ plan, interval } = byLink);

  // 2) nomes
  const names = [str(subPlan.name), str(product.product_name), str(product.name), str(p.product_name)].filter(Boolean) as string[];
  if (!plan) for (const n of names) if ((plan = planFromName(n))) break;
  if (!interval) {
    const freq = str(subPlan.frequency);
    if (freq === "annually") interval = "year";
    else if (freq === "monthly") interval = "month";
    else for (const n of names) if ((interval = intervalFromText(n))) break;
  }

  // 3) valor
  const amounts = [
    commissions.product_base_price,
    commissions.charge_amount,
    p.product_base_price,
    p.charge_amount,
    p.amount,
  ]
    .map((v) => (typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN))
    .filter((v) => Number.isFinite(v) && v > 0);
  const byAmount = fromAmount(amounts);
  if (byAmount) {
    if (!plan) plan = byAmount.plan;
    if (!interval && byAmount.plan === plan) interval = byAmount.interval;
  }
  if (plan && !interval) interval = "month";

  const amountBRL = plan && interval ? priceFor(plan, interval) : null;
  const next = str(subscription.next_payment);
  const nextPayment = next && !Number.isNaN(Date.parse(next)) ? new Date(next) : null;

  return {
    orderId,
    eventType,
    kind: kindOf(str(p.webhook_event_type) ?? "", orderStatus),
    email,
    plan,
    interval,
    method: str(p.payment_method) === "credit_card" ? "card" : "pix",
    subscriptionId: str(p.subscription_id) ?? str(subscription.id),
    amountBRL,
    nextPayment,
  };
}
