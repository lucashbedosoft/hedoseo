import { PLANS } from "@/lib/billing/plans";
import { WINDOW_DAYS } from "@/lib/metrics/compute";
import type { Metrics } from "@/lib/metrics/load";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v: number | null) => (v === null ? "—" : `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
const n = (v: number) => v.toLocaleString("pt-BR");
const hostOf = (u: string) => {
  try {
    return new URL(u).host;
  } catch {
    return u;
  }
};

/** A tela do painel. Separada da página para a página cuidar só de quem pode entrar. */
export function MetricsView({ m, error }: { m: Metrics | null; error: string | null }) {
  return (
    <section className="adm">
      <div className="app-head">
        <p className="eyebrow">Admin</p>
        <h1>
          Métricas do <em>negócio</em>
        </h1>
        <p className="sub">
          Funil dos últimos {WINDOW_DAYS} dias, receita recorrente, caixa do mês e cancelamentos. Os números vêm do
          banco no momento em que a página abre.
        </p>
      </div>

      {!m ? (
        <p className="pay-err" role="alert">
          Não deu para ler o banco agora: {error}
        </p>
      ) : (
        <>
          {!m.eventsTableReady && (
            <p className="pay-err" role="alert">
              A tabela do funil ainda não existe. Rode a migração supabase/migrations/20261202000100_funil.sql no
              Supabase para as auditorias e os cliques começarem a ser contados.
            </p>
          )}

          <div className="adm-cards">
            <div className="r-card">
              <p className="vlabel">MRR atual</p>
              <p className="r-big">{brl(m.subscriptions.mrrBRL)}</p>
              <p className="r-note">
                {n(m.subscriptions.payingAccounts)} {m.subscriptions.payingAccounts === 1 ? "conta pagante" : "contas pagantes"}. Plano
                anual entra dividido por 12.
              </p>
            </div>
            <div className="r-card">
              <p className="vlabel">Caixa líquido do mês</p>
              <p className="r-big">{brl(m.cash.netBRL)}</p>
              <p className="r-note">
                {brl(m.cash.grossBRL)} recebidos em {n(m.cash.payments)} {m.cash.payments === 1 ? "pagamento" : "pagamentos"}, menos{" "}
                {brl(m.cash.feesBRL)} de taxa estimada do meio de pagamento.
              </p>
            </div>
            <div className="r-card">
              <p className="vlabel">Churn em {WINDOW_DAYS} dias</p>
              <p className="r-big">{pct(m.subscriptions.churnRate)}</p>
              <p className="r-note">
                {n(m.subscriptions.churnedAccounts)}{" "}
                {m.subscriptions.churnedAccounts === 1 ? "conta deixou o plano vencer" : "contas deixaram o plano vencer"} sem renovar.
              </p>
            </div>
          </div>

          <div className="panel adm-block">
            <p className="vlabel">Funil · últimos {WINDOW_DAYS} dias</p>
            <ol className="adm-funnel">
              {m.funnel.map((s) => {
                const top = Math.max(1, m.funnel[0].count);
                return (
                  <li key={s.id}>
                    <div className="adm-funnel-row">
                      <span>{s.label}</span>
                      <b>{n(s.count)}</b>
                      {/* acima de 100% (ex.: assinou sem passar pelo clique contado) a taxa não diz nada */}
                      <small>{s.fromPrevious === null || s.fromPrevious > 1 ? "" : `${pct(s.fromPrevious)} do passo anterior`}</small>
                    </div>
                    <div className="r-meter" aria-hidden="true">
                      <i style={{ width: `${Math.min(100, (s.count / top) * 100)}%` }} />
                    </div>
                  </li>
                );
              })}
            </ol>
            <p className="side-note">
              Auditorias: {n(m.auditsFree)} sem login e {n(m.auditsLogged)} de contas. O clique no checkout conta também quem
              ainda não estava logado.
            </p>
          </div>

          <div className="panel adm-block">
            <p className="vlabel">Contatos da auditoria grátis</p>
            {!m.leads.ok ? (
              <p className="side-note">
                A tabela de contatos ainda não existe. Rode a migração supabase/migrations/20261202000300_leads.sql no Supabase.
              </p>
            ) : m.leads.rows.length === 0 ? (
              <p className="side-note">Ninguém deixou o e-mail ainda. Os contatos aparecem aqui assim que chegarem.</p>
            ) : (
              <>
                <p className="side-note">
                  {n(m.leads.last30)} {m.leads.last30 === 1 ? "pessoa deixou" : "pessoas deixaram"} o e-mail em {WINDOW_DAYS} dias. Quem
                  não criou conta ainda pode virar cliente: um e-mail pessoal oferecendo ajuda costuma funcionar.
                </p>
                <div className="adm-scroll">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th scope="col">Quando</th>
                        <th scope="col">E-mail</th>
                        <th scope="col">Site</th>
                        <th scope="col">Nota</th>
                        <th scope="col">Resumo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {m.leads.rows.map((l, i) => (
                        <tr key={i}>
                          <td>{l.created_at.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" })}</td>
                          <th scope="row">
                            <a href={`mailto:${l.email}`}>{l.email}</a>
                          </th>
                          <td>{l.url ? hostOf(l.url) : "—"}</td>
                          <td>{l.score ?? "—"}</td>
                          <td>{l.emailed_at ? "enviado" : "não enviado"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          <div className="panel adm-block">
            <p className="vlabel">Contas pagantes por plano</p>
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col">Plano</th>
                  <th scope="col">Mensalidade</th>
                  <th scope="col">Contas</th>
                </tr>
              </thead>
              <tbody>
                {(["starter", "pro", "agency"] as const).map((id) => (
                  <tr key={id}>
                    <th scope="row">{PLANS[id].name}</th>
                    <td>{brl(PLANS[id].priceBRL)}</td>
                    <td>{n(m.subscriptions.byPlan[id])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="panel adm-block adm-notes">
            <p className="vlabel">Como ler estes números</p>
            <ul>
              <li>
                <b>MRR</b> soma só assinaturas ativas. Quem cancelou e ainda tem dias pagos aparece em contas pagantes, mas
                não no MRR. O Pix não renova sozinho: conta enquanto o período estiver pago.
              </li>
              <li>
                <b>Caixa líquido</b> usa taxa de {m.fees.pix.toLocaleString("pt-BR")}% no Pix e {m.fees.card.toLocaleString("pt-BR")}% no
                cartão (ajuste em MP_FEE_PIX_PERCENT e MP_FEE_CARD_PERCENT). Não desconta custo de servidor nem impostos.
              </li>
              <li>
                <b>Churn</b> é uma aproximação: contas que venceram em {WINDOW_DAYS} dias sobre vencidas mais pagantes de hoje.
                Com poucos clientes, um cancelamento muda muito o número.
              </li>
              <li>
                <b>CAC e LTV</b> ficaram de fora: o sistema não sabe quanto você gasta para trazer clientes, e o LTV só faz
                sentido com alguns meses de histórico de cancelamento.
              </li>
            </ul>
            <p className="side-note">Atualizado em {m.generatedAt.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" })}.</p>
          </div>
        </>
      )}
    </section>
  );
}
