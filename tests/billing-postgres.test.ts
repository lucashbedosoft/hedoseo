import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PostgresBillingStore } from "@/lib/billing/store-postgres";

/**
 * Roda só com TEST_DATABASE_URL (banco descartável: as tabelas são recriadas).
 * Ex.: TEST_DATABASE_URL=postgres://postgres@localhost:5432/hedoseo_test npm test
 */
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("PostgresBillingStore", () => {
  let sql: ReturnType<typeof postgres>;
  let store: PostgresBillingStore;

  beforeAll(async () => {
    sql = postgres(url!, { onnotice: () => {} });
    await sql`drop table if exists usage, payments, subscriptions, accounts cascade`;
    for (const file of ["20261201000100_assinatura.sql", "20261202000000_starter_e_anual.sql"]) {
      await sql.unsafe(readFileSync(`supabase/migrations/${file}`, "utf8"));
    }
    await sql`drop table if exists muted_issues cascade`;
    await sql.unsafe(readFileSync("supabase/migrations/20261205000000_silenciados.sql", "utf8"));
    store = new PostgresBillingStore(sql);
  });
  afterAll(async () => {
    await sql?.end();
  });

  it("starter e ciclo anual são aceitos; o padrão é mensal", async () => {
    const acc = await store.createAccount("anual@a.com", "h-anual");
    const year = await store.createSubscription({ accountId: acc.id, plan: "starter", method: "pix", interval: "year" });
    const month = await store.createSubscription({ accountId: acc.id, plan: "pro", method: "card" });
    expect(year).toMatchObject({ plan: "starter", interval: "year" });
    expect(month.interval).toBe("month");
    expect((await store.getSubscription(year.id))?.interval).toBe("year");
  });

  it("avisos silenciados: por site, sem repetir, e somem com a conta", async () => {
    const acc = await store.createAccount("mudo@a.com", "h-mudo");
    await store.muteIssue(acc.id, "a.com", "noindex");
    await store.muteIssue(acc.id, "a.com", "noindex");
    await store.muteIssue(acc.id, "a.com", "missing-title");
    await store.muteIssue(acc.id, "b.com", "noindex");
    expect(await store.listMutedIssues(acc.id, "a.com")).toEqual(["missing-title", "noindex"]);
    await store.unmuteIssue(acc.id, "a.com", "noindex");
    await store.unmuteIssue(acc.id, "a.com", "noindex");
    expect(await store.listMutedIssues(acc.id, "a.com")).toEqual(["missing-title"]);
    await sql`delete from accounts where id = ${acc.id}`;
    expect(await store.listMutedIssues(acc.id, "b.com")).toEqual([]);
  });

  it("contas, assinaturas e pagamentos", async () => {
    const acc = await store.createAccount("a@a.com", "h1");
    expect((await store.findAccountByApiKeyHash("h1"))?.id).toBe(acc.id);
    expect(await store.findAccountByEmail("nao@existe.com")).toBeNull();

    const sub = await store.createSubscription({ accountId: acc.id, plan: "pro", method: "card" });
    expect(sub.status).toBe("pending");
    const end = new Date("2027-01-01T00:00:00Z");
    const up = await store.updateSubscription(sub.id, { status: "active", currentPeriodEnd: end, mpPreapprovalId: "pre_1" });
    expect(up.currentPeriodEnd?.toISOString()).toBe(end.toISOString());
    expect((await store.findSubscriptionByPreapproval("pre_1"))?.id).toBe(sub.id);
    expect(await store.listSubscriptions(acc.id)).toHaveLength(1);

    const base = { mpPaymentId: "p1", accountId: acc.id, subscriptionId: sub.id, plan: "pro" as const, method: "pix" as const, amountBRL: 79 };
    expect(await store.recordPayment({ ...base, status: "pending" })).toEqual({ firstApproval: false });
    expect(await store.recordPayment({ ...base, status: "approved" })).toEqual({ firstApproval: true });
    expect(await store.recordPayment({ ...base, status: "approved" })).toEqual({ firstApproval: false });
  });

  it("aprovação simultânea do mesmo pagamento só vale uma vez", async () => {
    const acc = await store.createAccount("b@b.com", "h2");
    const base = { mpPaymentId: "p2", accountId: acc.id, subscriptionId: null, plan: "pro" as const, method: "pix" as const, amountBRL: 79, status: "approved" };
    const results = await Promise.all(Array.from({ length: 8 }, () => store.recordPayment(base)));
    expect(results.filter((r) => r.firstApproval)).toHaveLength(1);
  });

  it("cota atômica com limite de auditorias e de sites", async () => {
    const limits = { audits: 5, sites: 2 };
    const results = await Promise.all(Array.from({ length: 12 }, () => store.consumeAudit("acc:x", "2026-12", "a.com", limits)));
    expect(results.filter((r) => r.ok)).toHaveLength(5);
    expect(results.find((r) => !r.ok)).toMatchObject({ reason: "audits" });

    expect((await store.consumeAudit("acc:y", "2026-12", "a.com", limits)).ok).toBe(true);
    expect((await store.consumeAudit("acc:y", "2026-12", "b.com", limits)).ok).toBe(true);
    expect(await store.consumeAudit("acc:y", "2026-12", "c.com", limits)).toMatchObject({ ok: false, reason: "sites" });
    expect((await store.consumeAudit("acc:y", "2026-12", "a.com", limits)).ok).toBe(true);

    await store.refundAudit("acc:y", "2026-12");
    expect(await store.getUsage("acc:y", "2026-12")).toEqual({ period: "2026-12", audits: 2, domains: ["a.com", "b.com"] });
    await store.refundAudit("acc:y", "2026-12", "b.com");
    expect(await store.getUsage("acc:y", "2026-12")).toEqual({ period: "2026-12", audits: 1, domains: ["a.com"] });
    const fresh = await store.consumeAudit("acc:w", "2026-12", "n.com", limits);
    const repeat = await store.consumeAudit("acc:w", "2026-12", "n.com", limits);
    expect([fresh.ok && fresh.newDomain, repeat.ok && repeat.newDomain]).toEqual([true, false]);
    expect((await store.getUsage("acc:z", "2026-12")).audits).toBe(0);
  });
});
