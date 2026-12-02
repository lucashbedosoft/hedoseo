import { createHash, randomBytes } from "node:crypto";
import type { MercadoPagoClient, MpPreapproval } from "./mercadopago";
import { isPaidPlan, pixDaysFor, PLAN_RANK, PLANS, priceFor, type BillingInterval, type PaidPlanId, type Plan } from "./plans";
import type { BillingStore, ConsumeResult, Subject, Subscription, SubscriptionStatus } from "./types";
import { subjectKey } from "./types";

const DAY = 24 * 3600_000;
/** Folga depois da data da próxima cobrança no cartão (o Mercado Pago tenta de novo por até 10 dias). */
export const CARD_GRACE_DAYS = 3;

export interface BillingConfig {
  /** URL pública do app, usada no back_url do checkout de cartão */
  appUrl: string;
  /** sal para o hash do IP de visitantes anônimos */
  ipSalt: string;
}

export interface BillingDeps {
  store: BillingStore;
  mp: MercadoPagoClient | null;
  config: BillingConfig;
  now?: () => Date;
}

/** Usuário logado (Supabase Auth), quando houver sessão no navegador. */
export interface SessionUser {
  id: string;
  email: string;
}

export class BillingError extends Error {
  constructor(
    message: string,
    public status: number,
    /** a mesma mensagem em inglês, para as telas de /en */
    public messageEn?: string,
  ) {
    super(message);
  }
}

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** Mês-calendário em São Paulo, ex.: "2026-12". A cota zera na virada do mês. */
export function usagePeriod(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" })
    .formatToParts(d);
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  return `${y}-${m}`;
}

/** Domínio usado na contagem de "sites": host sem "www.". */
export function siteKey(url: URL): string {
  return url.hostname.toLowerCase().replace(/^www\./, "");
}

const EXTERNAL_REF_PREFIX = "hedoseo-sub:";
export const externalRefFor = (subscriptionId: string) => `${EXTERNAL_REF_PREFIX}${subscriptionId}`;
export function parseExternalRef(ref: string | null | undefined): string | null {
  return ref?.startsWith(EXTERNAL_REF_PREFIX) ? ref.slice(EXTERNAL_REF_PREFIX.length) : null;
}

function mapPreapprovalStatus(s: string): SubscriptionStatus {
  if (s === "authorized") return "active";
  if (s === "paused") return "paused";
  if (s === "cancelled") return "cancelled";
  return "pending";
}

export function createBilling(deps: BillingDeps) {
  const { store, config } = deps;
  const now = deps.now ?? (() => new Date());

  function requireMp(): MercadoPagoClient {
    if (!deps.mp) throw new BillingError("Pagamentos não configurados (MERCADOPAGO_ACCESS_TOKEN ausente)", 503, "Payments aren't set up yet. Try again later.");
    return deps.mp;
  }

  function requirePrice(plan: PaidPlanId, interval: BillingInterval): number {
    const price = priceFor(plan, interval);
    if (price === null) throw new BillingError(`O plano ${PLANS[plan].name} não tem pagamento anual`, 400, `The ${plan === "agency" ? "Agency" : PLANS[plan].name} plan has no annual billing`);
    return price;
  }

  /** Plano vigente: o melhor entre as assinaturas com período pago ainda válido. */
  function planFromSubscriptions(subs: Subscription[]): { plan: Plan; subscription: Subscription | null } {
    const t = now().getTime();
    let best: Subscription | null = null;
    for (const s of subs) {
      if (s.status === "pending" || !s.currentPeriodEnd || s.currentPeriodEnd.getTime() <= t) continue;
      if (!best || PLAN_RANK[s.plan] > PLAN_RANK[best.plan]) best = s;
    }
    return { plan: best ? PLANS[best.plan] : PLANS.free, subscription: best };
  }

  async function planFor(subject: Subject) {
    if (subject.kind === "ip") return { plan: PLANS.free, subscription: null };
    return planFromSubscriptions(await store.listSubscriptions(subject.accountId));
  }

  /** Atualiza uma assinatura de cartão a partir do estado da preapproval no Mercado Pago. */
  async function syncCardSubscription(sub: Subscription, pre: MpPreapproval): Promise<Subscription> {
    const status = mapPreapprovalStatus(pre.status);
    let currentPeriodEnd = sub.currentPeriodEnd;
    if (status === "active") {
      // Paga até a próxima cobrança (+ folga para as novas tentativas do Mercado Pago).
      // Nunca encurta um período já concedido.
      const next = pre.next_payment_date ? new Date(pre.next_payment_date).getTime() : now().getTime();
      const candidate = new Date(Math.max(next, now().getTime()) + CARD_GRACE_DAYS * DAY);
      if (!currentPeriodEnd || candidate > currentPeriodEnd) currentPeriodEnd = candidate;
    }
    // paused/cancelled: mantém o período já pago, sem estender.
    return store.updateSubscription(sub.id, { status, currentPeriodEnd });
  }

  return {
    planFor,
    planFromSubscriptions,

    async createAccount(emailRaw: string) {
      const email = emailRaw.trim().toLowerCase();
      if (await store.findAccountByEmail(email)) throw new BillingError("E-mail já cadastrado", 409, "This email is already registered");
      const apiKey = `hk_${randomBytes(24).toString("base64url")}`;
      const account = await store.createAccount(email, hashApiKey(apiKey));
      return { account, apiKey };
    },

    /**
     * Resolve quem está chamando: chave de API (Bearer hk_...), usuário logado no site
     * (a conta tem o mesmo id do usuário do Supabase) ou visitante anônimo por IP.
     */
    async resolveSubject(req: Request, session?: SessionUser | null): Promise<Subject> {
      const auth = req.headers.get("authorization");
      const m = auth?.match(/^Bearer\s+(hk_[\w-]+)$/i);
      if (m) {
        const account = await store.findAccountByApiKeyHash(hashApiKey(m[1]));
        if (!account) throw new BillingError("Chave de API inválida", 401, "Invalid API key");
        return { kind: "account", accountId: account.id };
      }
      if (auth) throw new BillingError("Chave de API inválida", 401, "Invalid API key");
      if (session) {
        const account = await store.ensureAccount(session.id, session.email.toLowerCase());
        return { kind: "account", accountId: account.id };
      }
      const ip =
        req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconhecido";
      return { kind: "ip", ipHash: createHash("sha256").update(`${config.ipSalt}:${ip}`).digest("hex").slice(0, 32) };
    },

    /** Exige uma conta (rotas de assinatura): usuário logado ou chave de API. */
    async requireAccount(req: Request, session?: SessionUser | null) {
      const m = req.headers.get("authorization")?.match(/^Bearer\s+(hk_[\w-]+)$/i);
      if (m) {
        const account = await store.findAccountByApiKeyHash(hashApiKey(m[1]));
        if (!account) throw new BillingError("Chave de API inválida", 401, "Invalid API key");
        return account;
      }
      if (session) return store.ensureAccount(session.id, session.email.toLowerCase());
      throw new BillingError("Entre na sua conta para continuar", 401, "Log in to continue");
    },

    /** Gera (ou troca) a chave de API da conta. A chave só aparece uma vez. */
    async rotateApiKey(accountId: string) {
      const apiKey = `hk_${randomBytes(24).toString("base64url")}`;
      await store.setApiKeyHash(accountId, hashApiKey(apiKey));
      return apiKey;
    },

    /** Reserva 1 auditoria na cota. Devolve o limite de páginas do plano. */
    async reserveAudit(subject: Subject, url: URL) {
      const { plan } = await planFor(subject);
      const period = usagePeriod(now());
      const key = subjectKey(subject);
      const result: ConsumeResult = await store.consumeAudit(key, period, siteKey(url), {
        audits: plan.limits.auditsPerMonth,
        sites: plan.limits.maxSitesPerMonth,
      });
      return { plan, period, key, domain: siteKey(url), result };
    },
    /** Devolve a auditoria reservada (e o "site", se foi esta reserva que o adicionou). */
    refundAudit(r: { key: string; period: string; domain: string; result: ConsumeResult }) {
      return store.refundAudit(r.key, r.period, r.result.ok && r.result.newDomain ? r.domain : undefined);
    },

    async status(subject: Subject) {
      const { plan, subscription } = await planFor(subject);
      const usage = await store.getUsage(subjectKey(subject), usagePeriod(now()));
      return {
        plan: { id: plan.id, name: plan.name, limits: plan.limits },
        subscription: subscription && {
          id: subscription.id,
          method: subscription.method,
          interval: subscription.interval,
          status: subscription.status,
          currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null,
        },
        usage: {
          period: usage.period,
          audits: usage.audits,
          sites: usage.domains.length,
          auditsLeft: Math.max(0, plan.limits.auditsPerMonth - usage.audits),
        },
      };
    },

    /** Cartão recorrente: cria a preapproval e devolve o link do checkout do Mercado Pago. */
    async startCardCheckout(
      accountId: string,
      plan: PaidPlanId,
      payerEmail: string,
      interval: BillingInterval = "month",
      /** idioma da página de volta do Mercado Pago */
      lang: "pt" | "en" = "pt",
    ) {
      const mp = requireMp();
      const amountBRL = requirePrice(plan, interval);
      const sub = await store.createSubscription({ accountId, plan, method: "card", interval });
      const pre = await mp.createPreapproval({
        reason: `Hedoseo ${PLANS[plan].name} (${interval === "year" ? "anual" : "mensal"})`,
        amountBRL,
        frequencyMonths: interval === "year" ? 12 : 1,
        payerEmail,
        externalReference: externalRefFor(sub.id),
        backUrl: `${config.appUrl}${lang === "en" ? "/en/subscription/return" : "/assinatura/retorno"}`,
      });
      await store.updateSubscription(sub.id, { mpPreapprovalId: pre.id });
      if (!pre.init_point) throw new BillingError("Mercado Pago não devolveu o link de checkout", 502, "Mercado Pago didn't return a checkout link. Try again.");
      return { subscriptionId: sub.id, checkoutUrl: pre.init_point };
    },

    /** Pix: cobrança avulsa que libera 30 dias (mensal) ou 365 dias (anual) ao ser aprovada. */
    async startPixPayment(accountId: string, plan: PaidPlanId, payerEmail: string, interval: BillingInterval = "month") {
      const mp = requireMp();
      const amountBRL = requirePrice(plan, interval);
      const subs = await store.listSubscriptions(accountId);
      const sub =
        subs.find((s) => s.method === "pix" && s.plan === plan && s.interval === interval) ??
        (await store.createSubscription({ accountId, plan, method: "pix", interval }));
      const payment = await mp.createPixPayment({
        description: `Hedoseo ${PLANS[plan].name} (${pixDaysFor(interval)} dias)`,
        amountBRL,
        payerEmail,
        externalReference: externalRefFor(sub.id),
        // sem notification_url: o aviso chega pelo webhook do painel, que vem assinado
      });
      const td = payment.point_of_interaction?.transaction_data;
      return {
        subscriptionId: sub.id,
        paymentId: String(payment.id),
        amountBRL: payment.transaction_amount,
        pix: { qrCode: td?.qr_code ?? null, qrCodeBase64: td?.qr_code_base64 ?? null, ticketUrl: td?.ticket_url ?? null },
      };
    },

    async cancel(accountId: string, subscriptionId: string) {
      const sub = await store.getSubscription(subscriptionId);
      if (!sub || sub.accountId !== accountId) throw new BillingError("Assinatura não encontrada", 404, "Subscription not found");
      if (sub.method === "pix") {
        // Pix não renova sozinho: só marcamos; o acesso vai até o fim dos dias pagos.
        return store.updateSubscription(sub.id, { status: "cancelled" });
      }
      if (!sub.mpPreapprovalId) return store.updateSubscription(sub.id, { status: "cancelled" });
      const pre = await requireMp().cancelPreapproval(sub.mpPreapprovalId);
      return syncCardSubscription(sub, pre);
    },

    /**
     * Processa uma notificação já autenticada. Sempre busca o recurso na API do Mercado Pago
     * (nunca confia no corpo do webhook), então repetir a mesma notificação é seguro.
     */
    async handleNotification(type: string, dataId: string): Promise<{ handled: boolean; detail: string }> {
      const mp = requireMp();

      if (type === "subscription_preapproval") {
        const pre = await mp.getPreapproval(dataId);
        const sub =
          (await store.findSubscriptionByPreapproval(pre.id)) ??
          (await (async () => {
            const id = parseExternalRef(pre.external_reference);
            return id ? store.getSubscription(id) : null;
          })());
        if (!sub) return { handled: false, detail: `preapproval ${pre.id} sem assinatura local` };
        if (!sub.mpPreapprovalId) await store.updateSubscription(sub.id, { mpPreapprovalId: pre.id });
        const updated = await syncCardSubscription(sub, pre);
        return { handled: true, detail: `assinatura ${sub.id} -> ${updated.status}` };
      }

      if (type === "subscription_authorized_payment") {
        const ap = await mp.getAuthorizedPayment(dataId);
        const sub = await store.findSubscriptionByPreapproval(ap.preapproval_id);
        if (!sub) return { handled: false, detail: `authorized_payment de preapproval desconhecida ${ap.preapproval_id}` };
        if (ap.payment?.id) {
          await store.recordPayment({
            mpPaymentId: String(ap.payment.id),
            accountId: sub.accountId,
            subscriptionId: sub.id,
            plan: sub.plan,
            method: "card",
            status: ap.payment.status,
            amountBRL: ap.transaction_amount,
          });
        }
        const updated = await syncCardSubscription(sub, await mp.getPreapproval(ap.preapproval_id));
        return { handled: true, detail: `cobrança ${ap.id} (${ap.payment?.status ?? ap.status}); assinatura ${updated.status}` };
      }

      if (type === "payment") {
        const pay = await mp.getPayment(dataId);
        const subId = parseExternalRef(pay.external_reference);
        const sub = subId ? await store.getSubscription(subId) : null;
        if (!sub) return { handled: false, detail: `pagamento ${pay.id} sem assinatura local` };

        const { firstApproval } = await store.recordPayment({
          mpPaymentId: String(pay.id),
          accountId: sub.accountId,
          subscriptionId: sub.id,
          plan: sub.plan,
          method: sub.method,
          status: pay.status,
          amountBRL: pay.transaction_amount,
        });

        if (sub.method === "card") {
          // Cobrança de cartão: a fonte da verdade é a preapproval.
          if (!sub.mpPreapprovalId) return { handled: true, detail: "cobrança de cartão sem preapproval" };
          const updated = await syncCardSubscription(sub, await mp.getPreapproval(sub.mpPreapprovalId));
          return { handled: true, detail: `cobrança cartão ${pay.status}; assinatura ${updated.status}` };
        }

        // Pix
        if (!firstApproval) return { handled: true, detail: `pix ${pay.id} ${pay.status} (sem mudança)` };
        // O preço é o do ciclo da assinatura: um Pix mensal nunca libera o ano.
        const price = priceFor(sub.plan, sub.interval);
        if (price === null || pay.currency_id !== "BRL" || pay.transaction_amount + 0.001 < price) {
          console.error(`[billing] pix ${pay.id} com valor ${pay.transaction_amount} ${pay.currency_id} < ${price}`);
          return { handled: false, detail: "valor do pix menor que o preço do plano" };
        }
        const base = Math.max(now().getTime(), sub.currentPeriodEnd?.getTime() ?? 0);
        const updated = await store.updateSubscription(sub.id, {
          status: "active",
          currentPeriodEnd: new Date(base + pixDaysFor(sub.interval) * DAY),
        });
        return { handled: true, detail: `pix aprovado; acesso até ${updated.currentPeriodEnd?.toISOString()}` };
      }

      return { handled: false, detail: `tipo ignorado: ${type}` };
    },
  };
}

export type Billing = ReturnType<typeof createBilling>;
export { isPaidPlan };
