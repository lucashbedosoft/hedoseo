import type { AgencyBrand } from "../branding";
import type { KiwifyEvent } from "./kiwify";
import type { StripeEventData } from "./stripe";
import type { BillingInterval, PaidPlanId } from "./plans";

export interface Account {
  id: string;
  email: string;
  createdAt: Date;
}

export type PaymentMethod = "card" | "pix";

/**
 * - pending: checkout criado, ainda sem pagamento confirmado
 * - active: pagando (cartão autorizado ou Pix aprovado dentro do período)
 * - paused: pausada no Mercado Pago (cartão)
 * - cancelled: cancelada; o acesso segue até currentPeriodEnd
 */
export type SubscriptionStatus = "pending" | "active" | "paused" | "cancelled";

export interface Subscription {
  id: string;
  accountId: string;
  plan: PaidPlanId;
  method: PaymentMethod;
  /** ciclo de cobrança: mensal ou anual à vista */
  interval: BillingInterval;
  status: SubscriptionStatus;
  /** id da preapproval no Mercado Pago (só cartão) */
  mpPreapprovalId: string | null;
  /** até quando o acesso está pago. null = ainda não pago */
  currentPeriodEnd: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentRecord {
  mpPaymentId: string;
  accountId: string;
  subscriptionId: string | null;
  plan: PaidPlanId;
  method: PaymentMethod;
  status: string;
  amountBRL: number;
}

/** Quem consome a cota: conta logada ou visitante anônimo (por IP). */
export type Subject = { kind: "account"; accountId: string } | { kind: "ip"; ipHash: string };

export function subjectKey(s: Subject): string {
  return s.kind === "account" ? `acc:${s.accountId}` : `ip:${s.ipHash}`;
}

export interface UsageSnapshot {
  period: string;
  audits: number;
  domains: string[];
}

export type ConsumeResult =
  /** newDomain: este consumo adicionou o domínio ao período (para devolver junto se falhar) */
  | { ok: true; usage: UsageSnapshot; newDomain: boolean }
  | { ok: false; reason: "audits" | "sites"; usage: UsageSnapshot };

export interface BillingStore {
  createAccount(email: string, apiKeyHash: string): Promise<Account>;
  findAccountByApiKeyHash(hash: string): Promise<Account | null>;
  findAccountByEmail(email: string): Promise<Account | null>;
  findAccountById(id: string): Promise<Account | null>;
  /**
   * Garante a conta de cobrança de um usuário do login (Supabase Auth): o id da conta é o
   * mesmo id do usuário. Cria na primeira vez; depois só atualiza o e-mail.
   */
  ensureAccount(id: string, email: string): Promise<Account>;
  /** Troca a chave de API da conta (ex.: chave perdida). */
  setApiKeyHash(accountId: string, hash: string): Promise<void>;

  createSubscription(input: {
    accountId: string;
    plan: PaidPlanId;
    method: PaymentMethod;
    /** padrão: "month" */
    interval?: BillingInterval;
    mpPreapprovalId?: string | null;
  }): Promise<Subscription>;
  getSubscription(id: string): Promise<Subscription | null>;
  findSubscriptionByPreapproval(mpPreapprovalId: string): Promise<Subscription | null>;
  listSubscriptions(accountId: string): Promise<Subscription[]>;
  updateSubscription(
    id: string,
    patch: Partial<Pick<Subscription, "status" | "currentPeriodEnd" | "mpPreapprovalId" | "plan">>,
  ): Promise<Subscription>;

  /**
   * Registra um pagamento. Devolve true só na PRIMEIRA vez que este pagamento é visto com
   * status "approved" — é o que garante que um webhook repetido não estenda o Pix duas vezes.
   */
  recordPayment(p: PaymentRecord): Promise<{ firstApproval: boolean }>;

  /**
   * Consome 1 auditoria de forma atômica, respeitando o limite de auditorias e de domínios
   * distintos do período. Domínio já usado no período não conta como site novo.
   */
  consumeAudit(
    subject: string,
    period: string,
    domain: string,
    limits: { audits: number; sites: number },
  ): Promise<ConsumeResult>;
  /**
   * Devolve 1 auditoria (quando a auditoria falhou por erro nosso ou do site). Se `domain`
   * vier, ele sai da lista do período, para um domínio digitado errado não gastar um "site".
   */
  refundAudit(subject: string, period: string, domain?: string): Promise<void>;
  getUsage(subject: string, period: string): Promise<UsageSnapshot>;

  /**
   * Guarda um evento do webhook da Kiwify (uma vez por pedido + tipo de evento).
   * Devolve processed=true se este evento já tinha sido aplicado numa conta.
   */
  saveKiwifyEvent(e: KiwifyEvent, payload: unknown): Promise<{ processed: boolean }>;
  /** Marca o evento como aplicado na conta. */
  markKiwifyEventProcessed(orderId: string, eventType: string, accountId: string): Promise<void>;
  /** Eventos ainda não aplicados de um e-mail (compra feita antes de criar a conta), do mais antigo ao mais novo. */
  listPendingKiwifyEvents(email: string): Promise<KiwifyEvent[]>;

  /**
   * Guarda um evento do webhook do Stripe (uma vez por id de evento). Devolve processed=true se este
   * evento já tinha sido aplicado numa conta.
   */
  saveStripeEvent(e: StripeEventData): Promise<{ processed: boolean }>;
  /** Marca o evento como aplicado na conta. */
  markStripeEventProcessed(eventId: string, accountId: string): Promise<void>;
  /** Eventos ainda não aplicados de um e-mail (pagou antes de criar a conta), do mais antigo ao mais novo. */
  listPendingStripeEvents(email: string): Promise<StripeEventData[]>;

  /** Ids das verificações silenciadas pela conta num site (host normalizado: minúsculas, sem "www."). */
  listMutedIssues(accountId: string, siteHost: string): Promise<string[]>;
  /** Silencia um aviso. Idempotente: silenciar de novo não muda nada. */
  muteIssue(accountId: string, siteHost: string, checkId: string): Promise<void>;
  /** Volta a mostrar o aviso. Idempotente: tirar o que não está silenciado não é erro. */
  unmuteIssue(accountId: string, siteHost: string, checkId: string): Promise<void>;

  /** Marca branca da agência (nome, contato e logo opcional). */
  getBrand(accountId: string): Promise<AgencyBrand>;
  setBrand(accountId: string, brand: AgencyBrand): Promise<AgencyBrand>;
}
