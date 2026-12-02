import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { PLANS } from "@/lib/billing/plans";
import {
  cashFlow,
  ENGAGED_MIN_AUDITS,
  funnelSteps,
  monthKeySP,
  monthRangeSP,
  RETENTION_WINDOW_DAYS,
  retention,
  revenueMetrics,
  shiftMonth,
  startOfDaySP,
  subscribedSince,
  unitCost,
  type CostKind,
} from "@/lib/metrics/compute";
import { loadMetrics } from "@/lib/metrics/load";
import { addCostAction, deleteCostAction } from "./actions";
import { UnitEconomicsCalculator } from "./Calculator";

export const dynamic = "force-dynamic";

const DAY = 24 * 3600_000;
const PERIODS = { hoje: "Hoje", "7d": "7 dias", "30d": "30 dias" } as const;
type Period = keyof typeof PERIODS;
const KIND_LABEL: Record<CostKind, string> = {
  api: "API",
  infra: "Infraestrutura",
  marketing: "Marketing",
  other: "Outros",
};

const brl = (n: number, digits = 2) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: digits, maximumFractionDigits: digits });
const pct = (n: number | null, digits = 1) => (n === null ? "—" : `${(n * 100).toFixed(digits).replace(".", ",")}%`);
const int = (n: number) => n.toLocaleString("pt-BR");
const date = (d: Date | null) =>
  d ? d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "America/Sao_Paulo" }) : "—";
const monthName = (key: string) =>
  monthRangeSP(key).from.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });

export default async function Metrics({ searchParams }: { searchParams: Promise<{ mes?: string; funil?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const now = new Date();
  const currentMonth = monthKeySP(now);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes ?? "") && sp.mes! <= currentMonth ? sp.mes! : currentMonth;
  const period: Period = sp.funil && sp.funil in PERIODS ? (sp.funil as Period) : "hoje";
  const today = startOfDaySP(now);

  const data = await loadMetrics({ now, today, month });
  const rev = revenueMetrics(data.subs, now, month);
  const cash = cashFlow(data.payments, data.costs, month);
  const ret = retention(data.subs, data.activity, now);
  const unit = unitCost(data.costs, month, rev.subscribers, data.usage);

  const periodFrom = { hoje: today, "7d": new Date(now.getTime() - 7 * DAY), "30d": new Date(now.getTime() - 30 * DAY) }[period];
  const counts = { hoje: data.funnel.today, "7d": data.funnel.d7, "30d": data.funnel.d30 }[period];
  const steps = funnelSteps(counts, subscribedSince(data.subs, periodFrom));
  const top = Math.max(1, ...steps.map((s) => s.count));
  const monthCosts = data.costs.filter((c) => c.month === month);

  // valores iniciais da calculadora: dados reais do mês
  const arpa = rev.recurringAccounts ? rev.mrr / rev.recurringAccounts : PLANS.pro.priceBRL;
  const revenueBase = Math.max(rev.mrr, cash.cashIn);
  const margin = revenueBase > 0 ? Math.max(0, Math.min(1, 1 - unit.apiCost / revenueBase)) : 0.85;
  const q = (m: string, f = period) => `/admin/metrics?mes=${m}&funil=${f}`;

  return (
    <>
      <div className="app-head">
        <p className="eyebrow">Admin</p>
        <h1>Métricas</h1>
        <p className="sub muted">
          Eventos e cobranças reais do banco{data.source === "memory" ? " (modo desenvolvimento: dados em memória)" : ""}.
          Horários de São Paulo.
        </p>
      </div>

      {/* ---------- funil ---------- */}
      <section className="adm-sec" aria-labelledby="adm-funnel">
        <div className="adm-sec-head">
          <h2 id="adm-funnel">Funil</h2>
          <nav className="adm-tabs" aria-label="Período do funil">
            {(Object.keys(PERIODS) as Period[]).map((p) => (
              <Link key={p} href={q(month, p)} aria-current={p === period ? "page" : undefined}>
                {PERIODS[p]}
              </Link>
            ))}
          </nav>
        </div>
        <ol className="adm-funnel">
          {steps.map((s) => (
            <li key={s.key} title={`${s.label}: ${int(s.count)}`}>
              <span className="adm-f-label">{s.label}</span>
              <span className="adm-f-track" aria-hidden="true">
                <span className="adm-f-bar" style={{ width: `${Math.max(s.count ? 1.5 : 0, (s.count / top) * 100)}%` }} />
              </span>
              <b className="adm-f-n">{int(s.count)}</b>
              <span className="adm-f-conv">{s.fromPrev === null ? "" : `${pct(s.fromPrev)} da etapa anterior`}</span>
            </li>
          ))}
        </ol>
        <p className="adm-note">
          {int(counts.scans)} análises ({int(counts.scanErrors)} com erro do site) · {int(counts.promptCopies)} copiaram o
          prompt grátis. Pessoas distintas por etapa (navegador anônimo ou conta).
        </p>
      </section>

      {/* ---------- receita ---------- */}
      <section className="adm-sec" aria-labelledby="adm-rev">
        <div className="adm-sec-head">
          <h2 id="adm-rev">Receita</h2>
          <nav className="adm-tabs" aria-label="Mês">
            <Link href={q(shiftMonth(month, -1))}>← {monthName(shiftMonth(month, -1))}</Link>
            <span aria-current="page">{monthName(month)}</span>
            {month < currentMonth && <Link href={q(shiftMonth(month, 1))}>{monthName(shiftMonth(month, 1))} →</Link>}
          </nav>
        </div>
        <div className="adm-tiles">
          <Tile label="MRR (agora)" value={brl(rev.mrr)} note={`ARR ${brl(rev.arr, 0)} · anual conta 1/12 por mês`} />
          <Tile label="New MRR" value={brl(rev.newMrr)} note={`${rev.newCount} assinatura(s) nova(s) no mês`} tone={rev.newMrr > 0 ? "good" : undefined} />
          <Tile
            label="Churned MRR"
            value={brl(rev.churnedMrr)}
            note={`${rev.churnedCount} perdida(s) · churn ${pct(rev.logoChurnRate)} de contas`}
            tone={rev.churnedMrr > 0 ? "bad" : undefined}
          />
          <Tile
            label="Net New MRR"
            value={brl(rev.netNewMrr)}
            note="novo − perdido"
            tone={rev.netNewMrr < 0 ? "bad" : rev.netNewMrr > 0 ? "good" : undefined}
          />
        </div>
        {rev.byPlan.length > 0 && (
          <table className="adm-table">
            <caption>MRR por plano (agora)</caption>
            <thead>
              <tr>
                <th scope="col">Plano</th>
                <th scope="col">Contas</th>
                <th scope="col">MRR</th>
              </tr>
            </thead>
            <tbody>
              {rev.byPlan.map((r) => (
                <tr key={`${r.plan}-${r.cycle}`}>
                  <td>
                    {PLANS[r.plan].name} {r.cycle === "annual" ? "anual" : "mensal"}
                  </td>
                  <td>{r.accounts}</td>
                  <td>{brl(r.mrr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* ---------- caixa ---------- */}
      <section className="adm-sec" aria-labelledby="adm-cash">
        <h2 id="adm-cash">Fluxo de caixa de {monthName(month)}</h2>
        <div className="adm-tiles">
          <Tile label="Entradas" value={brl(cash.cashIn)} note={`${cash.payments} pagamento(s) aprovado(s); anual entra inteiro`} />
          <Tile label="Saídas" value={brl(cash.cashOut)} note="custos lançados abaixo" />
          <Tile label="Saldo do mês" value={brl(cash.net)} tone={cash.net < 0 ? "bad" : cash.net > 0 ? "good" : undefined} note="entradas − saídas" />
        </div>

        <div className="adm-costs">
          <table className="adm-table">
            <caption>Custos de {monthName(month)}</caption>
            <thead>
              <tr>
                <th scope="col">Tipo</th>
                <th scope="col">Descrição</th>
                <th scope="col">Valor</th>
                <th scope="col">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {monthCosts.length === 0 && (
                <tr>
                  <td colSpan={4} className="muted">
                    Nenhum custo lançado neste mês.
                  </td>
                </tr>
              )}
              {monthCosts.map((c) => (
                <tr key={c.id}>
                  <td>{KIND_LABEL[c.kind]}</td>
                  <td>{c.label}</td>
                  <td>{brl(c.amountBRL)}</td>
                  <td>
                    <form action={deleteCostAction}>
                      <input type="hidden" name="id" value={c.id} />
                      <button type="submit" className="linkish">
                        Remover
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <form action={addCostAction} className="adm-cost-form">
            <input type="hidden" name="month" value={month} />
            <label>
              Tipo
              <select name="kind" defaultValue="infra">
                {(Object.keys(KIND_LABEL) as CostKind[]).map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABEL[k]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Descrição
              <input name="label" required maxLength={120} placeholder="Vercel Pro, Google Ads…" />
            </label>
            <label>
              Valor (R$)
              <input name="amount" required inputMode="decimal" placeholder="0,00" pattern="[0-9.,]+" />
            </label>
            <button type="submit" className="btn btn-solid">
              Lançar custo
            </button>
          </form>
        </div>
      </section>

      {/* ---------- custo por assinante ---------- */}
      <section className="adm-sec" aria-labelledby="adm-unit">
        <h2 id="adm-unit">Custo de API por assinante ativo</h2>
        <div className="adm-tiles">
          <Tile
            label="Por assinante"
            value={unit.perSubscriber === null ? "—" : brl(unit.perSubscriber)}
            note={`${brl(unit.apiCost)} de API e infra ÷ ${unit.subscribers} assinante(s)`}
          />
          <Tile label="Auditorias completas" value={int(unit.audits)} note={`${int(unit.pages)} páginas rastreadas no mês`} />
          <Tile label="Por 1.000 páginas" value={unit.per1kPages === null ? "—" : brl(unit.per1kPages)} note="custo de API e infra ÷ páginas" />
        </div>
        <p className="adm-note">
          A análise e os prompts não chamam IA paga: o custo variável é servidor (Vercel), banco (Supabase), e-mail (Resend)
          e PageSpeed. Lance esses valores como API ou Infraestrutura no mês.
        </p>
      </section>

      {/* ---------- retenção ---------- */}
      <section className="adm-sec" aria-labelledby="adm-ret">
        <h2 id="adm-ret">Retenção</h2>
        <div className="adm-tiles">
          <Tile label="Engajados" value={int(ret.engaged.length)} note={`${ENGAGED_MIN_AUDITS}+ auditorias nos últimos ${RETENTION_WINDOW_DAYS} dias`} tone={ret.engaged.length ? "good" : undefined} />
          <Tile
            label="Risco de churn"
            value={int(ret.atRisk.length)}
            note="menos que isso (as semanais automáticas não contam)"
            tone={ret.atRisk.length ? "bad" : undefined}
          />
          <Tile label="Taxa de engajamento" value={pct(ret.engagedRate, 0)} note="sem contar quem assinou há menos de 14 dias" />
        </div>
        {ret.atRisk.length > 0 && (
          <div className="adm-scroll">
            <table className="adm-table">
              <caption>Assinantes em risco, os mais urgentes primeiro</caption>
              <thead>
                <tr>
                  <th scope="col">Conta</th>
                  <th scope="col">Plano</th>
                  <th scope="col">Auditorias (14d)</th>
                  <th scope="col">Última</th>
                  <th scope="col">Acesso até</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {ret.atRisk.map((r) => (
                  <tr key={r.accountId}>
                    <td className="adm-email">{r.email ?? r.accountId}</td>
                    <td>
                      {PLANS[r.plan].name} {r.cycle === "annual" ? "anual" : "mensal"}
                    </td>
                    <td>
                      {r.manualAudits}
                      {r.scheduledAudits ? <span className="muted"> (+{r.scheduledAudits} auto)</span> : null}
                    </td>
                    <td>{date(r.lastAuditAt)}</td>
                    <td>{date(r.periodEnd)}</td>
                    <td>
                      {r.cancelling ? (
                        <span className="adm-badge bad">Cancelou</span>
                      ) : r.isNew ? (
                        <span className="adm-badge">Novo</span>
                      ) : (
                        <span className="adm-badge mid">Inativo</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ---------- calculadora ---------- */}
      <section className="adm-sec" aria-labelledby="adm-calc">
        <h2 id="adm-calc">CAC, LTV e payback</h2>
        <p className="adm-note">
          Começa com os números reais de {monthName(month)}. Mude os campos para simular.
        </p>
        <UnitEconomicsCalculator
          key={month}
          initial={{
            marketingSpend: cash.costs.marketing,
            newCustomers: rev.newCount,
            arpa: Math.round(arpa * 100) / 100,
            grossMargin: Math.round(margin * 1000) / 1000,
            monthlyChurn: rev.logoChurnRate ?? 0.05,
          }}
          churnIsEstimate={rev.logoChurnRate === null}
        />
      </section>
    </>
  );
}

function Tile({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "good" | "bad" }) {
  return (
    <div className={`adm-tile${tone ? ` ${tone}` : ""}`}>
      <span className="adm-t-label">{label}</span>
      <b className="adm-t-value">{value}</b>
      {note && <span className="adm-t-note">{note}</span>}
    </div>
  );
}
