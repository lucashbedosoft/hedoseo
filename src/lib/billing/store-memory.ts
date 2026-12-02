import { randomUUID } from "node:crypto";
import type { Account, BillingStore, ConsumeResult, PaymentRecord, Subscription, UsageSnapshot } from "./types";

/**
 * Implementação em memória: usada nos testes e no `npm run dev` sem DATABASE_URL.
 * Não serve para produção (cada instância serverless teria sua própria memória).
 */
export class MemoryBillingStore implements BillingStore {
  private accounts = new Map<string, Account & { apiKeyHash: string | null }>();
  private subs = new Map<string, Subscription>();
  private payments = new Map<string, PaymentRecord & { approvedAt: Date | null }>();
  private usage = new Map<string, UsageSnapshot>();

  async createAccount(email: string, apiKeyHash: string): Promise<Account> {
    if (await this.findAccountByEmail(email)) throw new Error("E-mail já cadastrado");
    const acc = { id: randomUUID(), email, createdAt: new Date(), apiKeyHash };
    this.accounts.set(acc.id, acc);
    return strip(acc);
  }
  async findAccountByApiKeyHash(hash: string) {
    for (const a of this.accounts.values()) if (a.apiKeyHash === hash) return strip(a);
    return null;
  }
  async findAccountByEmail(email: string) {
    for (const a of this.accounts.values()) if (a.email === email) return strip(a);
    return null;
  }
  async ensureAccount(id: string, email: string): Promise<Account> {
    const existing = this.accounts.get(id);
    if (existing) {
      existing.email = email;
      return strip(existing);
    }
    const acc = { id, email, createdAt: new Date(), apiKeyHash: null };
    this.accounts.set(id, acc);
    return strip(acc);
  }
  async setApiKeyHash(accountId: string, hash: string) {
    const a = this.accounts.get(accountId);
    if (a) a.apiKeyHash = hash;
  }

  async createSubscription(input: Parameters<BillingStore["createSubscription"]>[0]): Promise<Subscription> {
    const now = new Date();
    const s: Subscription = {
      id: randomUUID(),
      accountId: input.accountId,
      plan: input.plan,
      method: input.method,
      cycle: input.cycle ?? "monthly",
      status: "pending",
      mpPreapprovalId: input.mpPreapprovalId ?? null,
      currentPeriodEnd: null,
      createdAt: now,
      updatedAt: now,
      startedAt: null,
      cancelledAt: null,
    };
    this.subs.set(s.id, s);
    return { ...s };
  }
  async getSubscription(id: string) {
    const s = this.subs.get(id);
    return s ? { ...s } : null;
  }
  async findSubscriptionByPreapproval(id: string) {
    for (const s of this.subs.values()) if (s.mpPreapprovalId === id) return { ...s };
    return null;
  }
  async listSubscriptions(accountId: string) {
    return [...this.subs.values()].filter((s) => s.accountId === accountId).map((s) => ({ ...s }));
  }
  async updateSubscription(id: string, patch: Partial<Subscription>) {
    const s = this.subs.get(id);
    if (!s) throw new Error(`Assinatura ${id} não encontrada`);
    const prevStatus = s.status;
    Object.assign(s, patch, { updatedAt: new Date() });
    // mesmo comportamento do gatilho subscriptions_track_dates do Postgres
    if (s.status === "active") {
      s.startedAt ??= new Date();
      s.cancelledAt = null;
    } else if ((s.status === "cancelled" || s.status === "paused") && s.startedAt && prevStatus !== s.status) {
      s.cancelledAt ??= new Date();
    }
    return { ...s };
  }

  async recordPayment(p: PaymentRecord) {
    const prev = this.payments.get(p.mpPaymentId);
    const approvedAt = prev?.approvedAt ?? (p.status === "approved" ? new Date() : null);
    this.payments.set(p.mpPaymentId, { ...p, approvedAt });
    return { firstApproval: p.status === "approved" && prev?.status !== "approved" };
  }

  async consumeAudit(subject: string, period: string, domain: string, limits: { audits: number; sites: number }): Promise<ConsumeResult> {
    const key = `${subject}|${period}`;
    const u = this.usage.get(key) ?? { period, audits: 0, domains: [] };
    if (u.audits >= limits.audits) return { ok: false, reason: "audits", usage: { ...u } };
    const known = u.domains.includes(domain);
    if (!known && u.domains.length >= limits.sites) return { ok: false, reason: "sites", usage: { ...u } };
    const next = { period, audits: u.audits + 1, domains: known ? u.domains : [...u.domains, domain] };
    this.usage.set(key, next);
    return { ok: true, usage: { ...next }, newDomain: !known };
  }
  async refundAudit(subject: string, period: string, domain?: string) {
    const u = this.usage.get(`${subject}|${period}`);
    if (u && u.audits > 0) u.audits -= 1;
    if (u && domain) u.domains = u.domains.filter((d) => d !== domain);
  }
  async getUsage(subject: string, period: string) {
    const u = this.usage.get(`${subject}|${period}`);
    return u ? { ...u, domains: [...u.domains] } : { period, audits: 0, domains: [] };
  }
  async listPayingAccountIds(now: Date) {
    const ids = new Set<string>();
    for (const s of this.subs.values()) {
      if (s.status !== "pending" && s.currentPeriodEnd && s.currentPeriodEnd > now) ids.add(s.accountId);
    }
    return [...ids];
  }
  /** Só leitura, para o painel de métricas em desenvolvimento. */
  allSubscriptions() {
    return [...this.subs.values()].map((s) => ({ ...s }));
  }
  allAccounts() {
    return [...this.accounts.values()].map(strip);
  }
  allPayments() {
    return [...this.payments.values()].map((p) => ({ ...p }));
  }
}

function strip(a: Account & { apiKeyHash: string | null }): Account {
  return { id: a.id, email: a.email, createdAt: a.createdAt };
}
