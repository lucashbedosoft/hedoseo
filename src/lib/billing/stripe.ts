import Stripe from "stripe";
import { PAID_PLAN_IDS, type BillingInterval, type PaidPlanId } from "./plans";

/**
 * Cobrança internacional em dólar pelo Stripe (site em inglês). A Kiwify (reais) continua valendo no Brasil.
 * Configuração só por variáveis de ambiente (ver .env.example); sem elas nada daqui roda e o site em inglês
 * volta a mandar para a Kiwify.
 */

const PRICE_ENV: Record<PaidPlanId, Record<BillingInterval, string>> = {
  starter: { month: "STRIPE_PRICE_STARTER_MONTHLY", year: "STRIPE_PRICE_STARTER_ANNUAL" },
  pro: { month: "STRIPE_PRICE_PRO_MONTHLY", year: "STRIPE_PRICE_PRO_ANNUAL" },
  agency: { month: "STRIPE_PRICE_AGENCY_MONTHLY", year: "STRIPE_PRICE_AGENCY_ANNUAL" },
};

/** Nomes das variáveis de preço, para mensagens e documentação. */
export const STRIPE_PRICE_ENV_NAMES = PAID_PLAN_IDS.flatMap((p) => [PRICE_ENV[p].month, PRICE_ENV[p].year]);

export const stripePriceId = (plan: PaidPlanId, interval: BillingInterval): string | null =>
  process.env[PRICE_ENV[plan][interval]]?.trim() || null;

/** Price do Stripe -> plano e ciclo (para quando o cliente troca de plano no portal). */
export function planFromStripePrice(priceId: string | null | undefined): { plan: PaidPlanId; interval: BillingInterval } | null {
  if (!priceId) return null;
  for (const plan of PAID_PLAN_IDS) {
    for (const interval of ["month", "year"] as const) {
      if (stripePriceId(plan, interval) === priceId) return { plan, interval };
    }
  }
  return null;
}

/** Cobrança por Stripe pronta: chave secreta e os seis Prices. O segredo do webhook é checado só na rota dele. */
export function isStripeConfigured(): boolean {
  if (!process.env.STRIPE_SECRET_KEY?.trim()) return false;
  return PAID_PLAN_IDS.every((p) => stripePriceId(p, "month") && stripePriceId(p, "year"));
}

let client: Stripe | null = null;
export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new StripeNotConfiguredError();
  return (client ??= new Stripe(key));
}

/** Só para testes. */
export function setStripeForTests(c: Stripe | null) {
  client = c;
}

export class StripeNotConfiguredError extends Error {
  constructor() {
    super("Stripe não configurado");
  }
}

/** Confere a assinatura (Stripe-Signature) sobre o corpo CRU e devolve o evento. Lança se for inválida. */
export function verifyStripeEvent(rawBody: string, signature: string | null, secret: string): Stripe.Event {
  if (!signature) throw new Error("Stripe-Signature ausente");
  // Só a verificação da assinatura: não faz chamada à API, então a chave é irrelevante.
  return new Stripe(process.env.STRIPE_SECRET_KEY?.trim() || "sk_unused").webhooks.constructEvent(rawBody, signature, secret);
}

export type StripeKind = "paid" | "updated" | "deleted" | "ignored";

/** O que o evento do Stripe diz, já limpo. É o que a cobrança aplica (e o que fica guardado para o primeiro login). */
export interface StripeEventData {
  eventId: string;
  eventType: string;
  kind: StripeKind;
  /** e-mail de quem pagou (cobrança sem conta ainda fica esperando por ele) */
  email: string | null;
  /** id do usuário logado (client_reference_id); só é aceito se tiver cara de uuid */
  accountId: string | null;
  /** id da assinatura no Stripe (sub_...) */
  subscriptionId: string | null;
  customerId: string | null;
  plan: PaidPlanId | null;
  interval: BillingInterval | null;
  /** status da assinatura no Stripe (active, past_due, canceled...) */
  status: string | null;
  cancelAtPeriodEnd: boolean;
  /** fim do período já pago (só nos eventos de assinatura) */
  periodEnd: Date | null;
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
/** Campos expansíveis do Stripe vêm como id (string) ou como objeto com id. */
const idOf = (v: unknown): string | null => str(v) ?? str(obj(v).id);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid = (v: unknown) => {
  const s = str(v);
  return s && UUID.test(s) ? s.toLowerCase() : null;
};

function fromMetadata(m: Obj): { plan: PaidPlanId | null; interval: BillingInterval | null } {
  const plan = str(m.plan);
  const interval = str(m.interval);
  return {
    plan: plan && (PAID_PLAN_IDS as string[]).includes(plan) ? (plan as PaidPlanId) : null,
    interval: interval === "month" || interval === "year" ? interval : null,
  };
}

/** Lê um evento já verificado. Tolerante: campo que não vem vira null, nunca exceção. */
export function parseStripeEvent(event: unknown): StripeEventData | null {
  const e = obj(event);
  const eventId = str(e.id);
  const eventType = str(e.type);
  if (!eventId || !eventType) return null;
  const o = obj(obj(e.data).object);
  const base: StripeEventData = {
    eventId,
    eventType,
    kind: "ignored",
    email: null,
    accountId: null,
    subscriptionId: null,
    customerId: idOf(o.customer),
    plan: null,
    interval: null,
    status: null,
    cancelAtPeriodEnd: false,
    periodEnd: null,
  };

  if (eventType === "checkout.session.completed") {
    // Só assinatura já paga. (Cartão confirma na hora; métodos assíncronos não são oferecidos.)
    if (o.mode !== "subscription") return base;
    if (o.payment_status !== "paid" && o.payment_status !== "no_payment_required") return base;
    const meta = obj(o.metadata);
    const email = str(obj(o.customer_details).email) ?? str(o.customer_email);
    return {
      ...base,
      kind: "paid",
      email: email?.toLowerCase() ?? null,
      accountId: uuid(o.client_reference_id) ?? uuid(meta.account_id),
      subscriptionId: idOf(o.subscription),
      status: "active",
      ...fromMetadata(meta),
    };
  }

  if (eventType === "customer.subscription.updated" || eventType === "customer.subscription.deleted") {
    const meta = obj(o.metadata);
    const item = obj(obj(obj(o.items).data as unknown[])[0]);
    const byPrice = planFromStripePrice(str(obj(item.price).id));
    // Nas versões novas da API o fim do período fica no item; nas antigas, na assinatura.
    const end = typeof item.current_period_end === "number" ? item.current_period_end : typeof o.current_period_end === "number" ? o.current_period_end : null;
    const fromMeta = fromMetadata(meta);
    return {
      ...base,
      kind: eventType.endsWith("deleted") ? "deleted" : "updated",
      accountId: uuid(meta.account_id),
      subscriptionId: str(o.id),
      plan: byPrice?.plan ?? fromMeta.plan,
      interval: byPrice?.interval ?? fromMeta.interval,
      status: str(o.status),
      cancelAtPeriodEnd: o.cancel_at_period_end === true,
      periodEnd: end ? new Date(end * 1000) : null,
    };
  }

  return base;
}

/** Reidrata um evento guardado no banco (datas viram texto no JSON). */
export function reviveStripeEvent(raw: unknown): StripeEventData {
  const d = obj(raw) as unknown as StripeEventData & { periodEnd: string | Date | null };
  return { ...d, periodEnd: d.periodEnd ? new Date(d.periodEnd) : null };
}
