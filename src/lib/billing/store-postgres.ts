import postgres from "postgres";
import { EMPTY_BRAND, type AgencyBrand } from "../branding";
import { parseDatabaseUrl } from "@/lib/db/parse-url";
import type { KiwifyEvent, KiwifyKind } from "./kiwify";
import { reviveStripeEvent, type StripeEventData } from "./stripe";
import type { BillingInterval, PaidPlanId } from "./plans";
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
  billing_interval: BillingInterval;
  status: SubscriptionStatus;
  mp_preapproval_id: string | null;
  current_period_end: Date | null;
  created_at: Date;
  updated_at: Date;
}

const toSub = (r: SubRow): Subscription => ({
  id: r.id,
  accountId: r.account_id,
  plan: r.plan,
  method: r.method,
  interval: r.billing_interval ?? "month",
  status: r.status,
  mpPreapprovalId: r.mp_preapproval_id,
  currentPeriodEnd: r.current_period_end,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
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
  async findAccountById(id: string) {
    const [r] = await this.sql`select id, email, created_at from accounts where id = ${id}`;
    return r ? toAccount(r as never) : null;
  }
  async ensureAccount(id: string, email: string) {
    return this.sql.begin(async (tx) => {
      const q = tx as unknown as Sql;
      const [byId] = await q`select id, email, created_at from accounts where id = ${id}`;
      if (byId) {
        if (byId.email !== email) {
          const [updated] = await q`
            update accounts set email = ${email} where id = ${id} returning id, email, created_at`;
          return toAccount(updated as never);
        }
        return toAccount(byId as never);
      }

      const [byEmail] = await q`
        select id, email, created_at from accounts where lower(email) = lower(${email}) limit 1`;
      if (byEmail && byEmail.id !== id) {
        const [reg] = await q<{ t: string | null }[]>`select to_regclass('auth.users')::text as t`;
        if (reg?.t) {
          const [live] = await q`select 1 from auth.users where id = ${byEmail.id} limit 1`;
          if (live) {
            throw new Error("Conta ativa já existe com este e-mail");
          }
        }
        // Conta órfã (usuário apagado no Auth e recriado com o mesmo e-mail): religa o id preservando assinaturas, pagamentos e histórico.
        const [relinked] = await q`
          update accounts set id = ${id}, email = ${email} where id = ${byEmail.id}
          returning id, email, created_at`;
        const [eventsTbl] = await q<{ t: string | null }[]>`select to_regclass('public.events')::text as t`;
        if (eventsTbl?.t) {
          await q`update events set account_id = ${id} where account_id = ${byEmail.id}`;
        }
        const oldSubj = `acc:${byEmail.id}`;
        const newSubj = `acc:${id}`;
        await q`
          insert into usage (subject, period, audits, domains)
          select ${newSubj}, period, audits, domains
          from usage where subject = ${oldSubj}
          on conflict (subject, period) do update set
            audits = usage.audits + excluded.audits,
            domains = (select coalesce(array_agg(distinct d), '{}') from unnest(usage.domains || excluded.domains) as d)`;
        await q`delete from usage where subject = ${oldSubj}`;
        return toAccount(relinked as never);
      }

      const [r] = await q`
        insert into accounts (id, email) values (${id}, ${email})
        on conflict (id) do update set email = excluded.email
        returning id, email, created_at`;
      return toAccount(r as never);
    });
  }
  async setApiKeyHash(accountId: string, hash: string) {
    await this.sql`update accounts set api_key_hash = ${hash} where id = ${accountId}`;
  }

  async createSubscription(input: Parameters<BillingStore["createSubscription"]>[0]) {
    const [r] = await this.sql<SubRow[]>`
      insert into subscriptions (account_id, plan, method, billing_interval, mp_preapproval_id)
      values (${input.accountId}, ${input.plan}, ${input.method}, ${input.interval ?? "month"}, ${input.mpPreapprovalId ?? null})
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

  async saveKiwifyEvent(e: KiwifyEvent, payload: unknown) {
    await this.sql`
      insert into kiwify_events (order_id, event_type, kind, email, plan, billing_interval, method,
        kiwify_subscription_id, amount_brl, next_payment, payload)
      values (${e.orderId}, ${e.eventType}, ${e.kind}, ${e.email}, ${e.plan}, ${e.interval}, ${e.method},
        ${e.subscriptionId}, ${e.amountBRL}, ${e.nextPayment}, ${this.sql.json(payload as never)})
      on conflict (order_id, event_type) do nothing`;
    const [r] = await this.sql<{ processed: boolean }[]>`
      select processed_at is not null as processed from kiwify_events
      where order_id = ${e.orderId} and event_type = ${e.eventType}`;
    return { processed: !!r?.processed };
  }
  async markKiwifyEventProcessed(orderId: string, eventType: string, accountId: string) {
    await this.sql`
      update kiwify_events set processed_at = now(), account_id = ${accountId}
      where order_id = ${orderId} and event_type = ${eventType}`;
  }
  async listPendingKiwifyEvents(email: string) {
    const rows = await this.sql<
      {
        order_id: string;
        event_type: string;
        kind: KiwifyKind;
        email: string | null;
        plan: PaidPlanId | null;
        billing_interval: BillingInterval | null;
        method: PaymentMethod;
        kiwify_subscription_id: string | null;
        amount_brl: string | null;
        next_payment: Date | null;
      }[]
    >`
      select order_id, event_type, kind, email, plan, billing_interval, method, kiwify_subscription_id, amount_brl, next_payment
      from kiwify_events where email = ${email} and processed_at is null order by created_at`;
    return rows.map((r) => ({
      orderId: r.order_id,
      eventType: r.event_type,
      kind: r.kind,
      email: r.email,
      plan: r.plan,
      interval: r.billing_interval,
      method: r.method,
      subscriptionId: r.kiwify_subscription_id,
      amountBRL: r.amount_brl === null ? null : Number(r.amount_brl),
      nextPayment: r.next_payment,
    }));
  }

  async saveStripeEvent(e: StripeEventData) {
    await this.sql`
      insert into stripe_events (event_id, event_type, kind, email, data)
      values (${e.eventId}, ${e.eventType}, ${e.kind}, ${e.email}, ${this.sql.json(JSON.parse(JSON.stringify(e)))})
      on conflict (event_id) do nothing`;
    const [r] = await this.sql<{ processed: boolean }[]>`
      select processed_at is not null as processed from stripe_events where event_id = ${e.eventId}`;
    return { processed: !!r?.processed };
  }
  async markStripeEventProcessed(eventId: string, accountId: string) {
    await this.sql`update stripe_events set processed_at = now(), account_id = ${accountId} where event_id = ${eventId}`;
  }
  async listPendingStripeEvents(email: string) {
    const rows = await this.sql<{ data: unknown }[]>`
      select data from stripe_events where email = ${email} and processed_at is null order by created_at`;
    return rows.map((r) => reviveStripeEvent(r.data));
  }

  async listMutedIssues(accountId: string, siteHost: string) {
    const rows = await this.sql<{ check_id: string }[]>`
      select check_id from muted_issues where account_id = ${accountId} and site_host = ${siteHost} order by check_id`;
    return rows.map((r) => r.check_id);
  }
  async muteIssue(accountId: string, siteHost: string, checkId: string) {
    await this.sql`
      insert into muted_issues (account_id, site_host, check_id) values (${accountId}, ${siteHost}, ${checkId})
      on conflict do nothing`;
  }
  async unmuteIssue(accountId: string, siteHost: string, checkId: string) {
    await this.sql`
      delete from muted_issues where account_id = ${accountId} and site_host = ${siteHost} and check_id = ${checkId}`;
  }

  async getBrand(accountId: string): Promise<AgencyBrand> {
    const [r] = await this.sql<{ brand_name: string | null; brand_contact: string | null; brand_logo: string | null }[]>`
      select brand_name, brand_contact, brand_logo from accounts where id = ${accountId}`;
    if (!r) return { ...EMPTY_BRAND };
    return {
      name: r.brand_name ?? "",
      contact: r.brand_contact ?? "",
      logo: r.brand_logo ?? null,
    };
  }

  async setBrand(accountId: string, brand: AgencyBrand): Promise<AgencyBrand> {
    const [r] = await this.sql<{ brand_name: string | null; brand_contact: string | null; brand_logo: string | null }[]>`
      update accounts
      set brand_name = ${brand.name || null},
          brand_contact = ${brand.contact || null},
          brand_logo = ${brand.logo ?? null}
      where id = ${accountId}
      returning brand_name, brand_contact, brand_logo`;
    if (!r) return { ...EMPTY_BRAND };
    return {
      name: r.brand_name ?? "",
      contact: r.brand_contact ?? "",
      logo: r.brand_logo ?? null,
    };
  }
}
