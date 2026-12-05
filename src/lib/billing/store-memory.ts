import { randomUUID } from "node:crypto";
import { EMPTY_BRAND, type AgencyBrand } from "../branding";
import type { KiwifyEvent } from "./kiwify";
import type { StripeEventData } from "./stripe";
import type { Account, BillingStore, ConsumeResult, PaymentRecord, Subscription, UsageSnapshot } from "./types";

/**
 * Implementação em memória: usada nos testes e no `npm run dev` sem DATABASE_URL.
 * Não serve para produção (cada instância serverless teria sua própria memória).
 */
export class MemoryBillingStore implements BillingStore {
  private accounts = new Map<string, Account & { apiKeyHash: string | null }>();
  private subs = new Map<string, Subscription>();
  private payments = new Map<string, PaymentRecord>();
  private usage = new Map<string, UsageSnapshot>();
  private stripe = new Map<string, { e: StripeEventData; processed: boolean; seq: number }>();
  private kiwify = new Map<string, { e: KiwifyEvent; processed: boolean; seq: number }>();
  /** conta|host -> ids das verificações silenciadas */
  private muted = new Map<string, Set<string>>();
  private brands = new Map<string, AgencyBrand>();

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
  async findAccountById(id: string) {
    const a = this.accounts.get(id);
    return a ? strip(a) : null;
  }
  async ensureAccount(id: string, email: string): Promise<Account> {
    const existing = this.accounts.get(id);
    if (existing) {
      existing.email = email;
      return strip(existing);
    }
    const byEmail = [...this.accounts.values()].find((a) => a.email.toLowerCase() === email.toLowerCase());
    if (byEmail && byEmail.id !== id) {
      const oldId = byEmail.id;
      this.accounts.delete(oldId);
      const relinked = { ...byEmail, id, email };
      this.accounts.set(id, relinked);
      for (const s of this.subs.values()) if (s.accountId === oldId) s.accountId = id;
      for (const p of this.payments.values()) if (p.accountId === oldId) p.accountId = id;
      const prefix = `${oldId}|`;
      for (const [k, v] of [...this.muted.entries()]) {
        if (k.startsWith(prefix)) {
          this.muted.delete(k);
          this.muted.set(`${id}|${k.slice(prefix.length)}`, v);
        }
      }
      const oldBrand = this.brands.get(oldId);
      if (oldBrand) {
        this.brands.delete(oldId);
        this.brands.set(id, oldBrand);
      }
      const oldSubj = `acc:${oldId}`;
      const newSubj = `acc:${id}`;
      for (const [k, u] of [...this.usage.entries()]) {
        if (k.startsWith(`${oldSubj}|`)) {
          const period = k.slice(oldSubj.length + 1);
          const targetKey = `${newSubj}|${period}`;
          const cur = this.usage.get(targetKey);
          this.usage.delete(k);
          this.usage.set(targetKey, {
            period,
            audits: (cur?.audits ?? 0) + u.audits,
            domains: [...new Set([...(cur?.domains ?? []), ...u.domains])],
          });
        }
      }
      return strip(relinked);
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
      interval: input.interval ?? "month",
      status: "pending",
      mpPreapprovalId: input.mpPreapprovalId ?? null,
      currentPeriodEnd: null,
      createdAt: now,
      updatedAt: now,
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
    Object.assign(s, patch, { updatedAt: new Date() });
    return { ...s };
  }

  async recordPayment(p: PaymentRecord) {
    const prev = this.payments.get(p.mpPaymentId);
    this.payments.set(p.mpPaymentId, { ...p });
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

  async saveKiwifyEvent(e: KiwifyEvent) {
    const key = `${e.orderId}|${e.eventType}`;
    const prev = this.kiwify.get(key);
    if (prev) return { processed: prev.processed };
    this.kiwify.set(key, { e: { ...e }, processed: false, seq: this.kiwify.size });
    return { processed: false };
  }
  async markKiwifyEventProcessed(orderId: string, eventType: string) {
    const row = this.kiwify.get(`${orderId}|${eventType}`);
    if (row) row.processed = true;
  }
  async listPendingKiwifyEvents(email: string) {
    return [...this.kiwify.values()]
      .filter((r) => !r.processed && r.e.email === email)
      .sort((a, b) => a.seq - b.seq)
      .map((r) => ({ ...r.e }));
  }

  async saveStripeEvent(e: StripeEventData) {
    const prev = this.stripe.get(e.eventId);
    if (prev) return { processed: prev.processed };
    this.stripe.set(e.eventId, { e: { ...e }, processed: false, seq: this.stripe.size });
    return { processed: false };
  }
  async markStripeEventProcessed(eventId: string) {
    const row = this.stripe.get(eventId);
    if (row) row.processed = true;
  }
  async listPendingStripeEvents(email: string) {
    return [...this.stripe.values()]
      .filter((r) => !r.processed && r.e.email === email)
      .sort((a, b) => a.seq - b.seq)
      .map((r) => ({ ...r.e }));
  }

  async listMutedIssues(accountId: string, siteHost: string) {
    return [...(this.muted.get(`${accountId}|${siteHost}`) ?? [])].sort();
  }
  async muteIssue(accountId: string, siteHost: string, checkId: string) {
    const key = `${accountId}|${siteHost}`;
    this.muted.set(key, (this.muted.get(key) ?? new Set()).add(checkId));
  }
  async unmuteIssue(accountId: string, siteHost: string, checkId: string) {
    this.muted.get(`${accountId}|${siteHost}`)?.delete(checkId);
  }

  async getBrand(accountId: string): Promise<AgencyBrand> {
    return this.brands.get(accountId) ?? { ...EMPTY_BRAND };
  }

  async setBrand(accountId: string, brand: AgencyBrand): Promise<AgencyBrand> {
    const saved = { ...brand };
    this.brands.set(accountId, saved);
    return saved;
  }
}

function strip(a: Account & { apiKeyHash: string | null }): Account {
  return { id: a.id, email: a.email, createdAt: a.createdAt };
}
