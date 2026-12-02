import postgres from "postgres";
import { parseDatabaseUrl } from "@/lib/db/parse-url";
import type { BillingCycle, PaidPlanId } from "./plans";
import type {
  Account,
  BillingStore,
  ConsumeResult,
  PaymentMethod,
  PaymentRecord,
  Subscription,
  SubscriptionStatus,
  UsageSnapshot,
} from "./types";

type Sql = ReturnType<typeof postgres>;

interface SubRow {
  id: string;
  account_id: string;
  plan: PaidPlanId;
  method: PaymentMethod;
  cycle: BillingCycle | null;
  status: SubscriptionStatus;
  mp_preapproval_id: string | null;
  current_period_end: Date | null;
  created_at: Date;
  updated_at: Date;
  started_at?: Date | null;
  cancelled_at?: Date | null;
}

const toSub = (r: SubRow): Subscription => ({
  id: r.id,
  accountId: r.account_id,
  plan: r.plan,
  method: r.method,
  cycle: r.cycle ?? "monthly",
  status: r.status,
  mpPreapprovalId: r.mp_preapproval_id,
  currentPeriodEnd: r.current_period_end,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  startedAt: r.started_at ?? null,
  cancelledAt: r.cancelled_at ?? null,
});

const toAccount = (r: { id: string; email: string; created_at: Date }): Account => ({
  id: r.id,
  email: r.email,
  createdAt: r.created_at,
});

/** Store em Postgres (schema em supabase/migrations/20261201000100_assinatura.sql). */
export class PostgresBillingStore implements BillingStore {
  constructor(private sql: Sql) {}

  static fromUrl(url: string): PostgresBillingStore {
    // prepare:false para funcionar atrás do pooler do Supabase (pgbouncer em modo transação)
    // Lê o endereço com tolerância a senha com símbolos ou entre colchetes (ver parse-url.ts)
    return new PostgresBillingStore(postgres({ ...parseDatabaseUrl(url), max: 5, prepare: false }));
  }

  async close() {
    await this.sql.end();
  }

  async createAccount(email: string, apiKeyHash: string) {
    const [r] = await this.sql`
      insert into accounts (email, api_key_hash) values (${email}, ${apiKeyHash})
      returning id, email, created_at`;
    return toAccount(r as never);
  }
  async findAccountByApiKeyHash(hash: string) {
    const [r] = await this.sql`select id, email, created_at from accounts where api_key_hash = ${hash}`;
    return r ? toAccount(r as never) : null;
  }
  async findAccountByEmail(email: string) {
    const [r] = await this.sql`select id, email, created_at from accounts where email = ${email}`;
    return r ? toAccount(r as never) : null;
  }
  async ensureAccount(id: string, email: string) {
    const [r] = await this.sql`
      insert into accounts (id, email) values (${id}, ${email})
      on conflict (id) do update set email = excluded.email
      returning id, email, created_at`;
    return toAccount(r as never);
  }
  async setApiKeyHash(accountId: string, hash: string) {
    await this.sql`update accounts set api_key_hash = ${hash} where id = ${accountId}`;
  }

  async createSubscription(input: Parameters<BillingStore["createSubscription"]>[0]) {
    const [r] = await this.sql<SubRow[]>`
      insert into subscriptions (account_id, plan, method, cycle, mp_preapproval_id)
      values (${input.accountId}, ${input.plan}, ${input.method}, ${input.cycle ?? "monthly"}, ${input.mpPreapprovalId ?? null})
      returning *`;
    return toSub(r);
  }
  async getSubscription(id: string) {
    const [r] = await this.sql<SubRow[]>`select * from subscriptions where id = ${id}`;
    return r ? toSub(r) : null;
  }
  async findSubscriptionByPreapproval(id: string) {
    const [r] = await this.sql<SubRow[]>`select * from subscriptions where mp_preapproval_id = ${id}`;
    return r ? toSub(r) : null;
  }
  async listSubscriptions(accountId: string) {
    const rows = await this.sql<SubRow[]>`
      select * from subscriptions where account_id = ${accountId} order by created_at desc`;
    return rows.map(toSub);
  }
  async updateSubscription(
    id: string,
    patch: Partial<Pick<Subscription, "status" | "currentPeriodEnd" | "mpPreapprovalId" | "plan">>,
  ) {
    const cols: Record<string, unknown> = {};
    if (patch.status !== undefined) cols.status = patch.status;
    if (patch.currentPeriodEnd !== undefined) cols.current_period_end = patch.currentPeriodEnd;
    if (patch.mpPreapprovalId !== undefined) cols.mp_preapproval_id = patch.mpPreapprovalId;
    if (patch.plan !== undefined) cols.plan = patch.plan;
    const [r] = Object.keys(cols).length
      ? await this.sql<SubRow[]>`
          update subscriptions set ${this.sql(cols as Record<string, never>)}, updated_at = now()
          where id = ${id} returning *`
      : await this.sql<SubRow[]>`select * from subscriptions where id = ${id}`;
    if (!r) throw new Error(`Assinatura ${id} não encontrada`);
    return toSub(r);
  }

  async recordPayment(p: PaymentRecord) {
    await this.sql`
      insert into payments (mp_payment_id, account_id, subscription_id, plan, method, status, amount_brl)
      values (${p.mpPaymentId}, ${p.accountId}, ${p.subscriptionId}, ${p.plan}, ${p.method}, ${p.status}, ${p.amountBRL})
      on conflict (mp_payment_id) do update set status = excluded.status, updated_at = now()`;
    if (p.status !== "approved") return { firstApproval: false };
    // Dois webhooks simultâneos do mesmo pagamento: o UPDATE trava a linha e reavalia o
    // WHERE, então só um deles vê approved_at nulo e "ganha" a aprovação.
    const won = await this.sql`
      update payments set approved_at = now()
      where mp_payment_id = ${p.mpPaymentId} and approved_at is null
      returning 1`;
    return { firstApproval: won.length === 1 };
  }

  async consumeAudit(
    subject: string,
    period: string,
    domain: string,
    limits: { audits: number; sites: number },
  ): Promise<ConsumeResult> {
    // Uma única instrução: o UPDATE só acontece se couber no limite, então duas
    // auditorias simultâneas não passam juntas do teto.
    const rows = await this.sql<{ audits: number; domains: string[]; known: boolean }[]>`
      with before as (
        select ${domain} = any(domains) as known from usage where subject = ${subject} and period = ${period}
      )
      insert into usage (subject, period, audits, domains)
      select ${subject}, ${period}, 1, array[${domain}]::text[]
      where ${limits.audits} > 0 and ${limits.sites} > 0
      on conflict (subject, period) do update set
        audits = usage.audits + 1,
        domains = case when ${domain} = any(usage.domains) then usage.domains
                       else array_append(usage.domains, ${domain}) end
      where usage.audits < ${limits.audits}
        and (${domain} = any(usage.domains) or cardinality(usage.domains) < ${limits.sites})
      returning audits, domains, coalesce((select known from before), false) as known`;
    if (rows[0]) {
      const { audits, domains, known } = rows[0];
      return { ok: true, usage: { period, audits, domains }, newDomain: !known };
    }
    const usage = await this.getUsage(subject, period);
    const reason = usage.audits >= limits.audits ? "audits" : "sites";
    return { ok: false, reason, usage };
  }

  async refundAudit(subject: string, period: string, domain?: string) {
    await this.sql`
      update usage set
        audits = greatest(audits - 1, 0),
        domains = case when ${domain ?? null}::text is null then domains else array_remove(domains, ${domain ?? null}::text) end
      where subject = ${subject} and period = ${period}`;
  }

  async getUsage(subject: string, period: string): Promise<UsageSnapshot> {
    const [r] = await this.sql<{ audits: number; domains: string[] }[]>`
      select audits, domains from usage where subject = ${subject} and period = ${period}`;
    return r ? { period, audits: r.audits, domains: r.domains } : { period, audits: 0, domains: [] };
  }

  async listPayingAccountIds(now: Date) {
    const rows = await this.sql<{ account_id: string }[]>`
      select distinct account_id from subscriptions
      where status <> 'pending' and current_period_end > ${now}`;
    return rows.map((r) => r.account_id);
  }
}
