import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Report } from "@/components/report/Report";
import { getBilling } from "@/lib/billing";
import { compareAudits } from "@/lib/history/compare";
import type { AuditRow, SiteRow } from "@/lib/history/save";
import { applyFixAccess, type FixPlan } from "@/lib/plan-features";
import { getCurrentUser } from "@/lib/supabase/server";
import { AuditForm, DeleteSiteButton, SiteToggles } from "../../components";
import { Delta, fmtDate, hostOf, scoreTone } from "../../format";

export const dynamic = "force-dynamic";

const SEV_LABEL = { critical: "crítico", warning: "atenção", notice: "aviso" } as const;

type HistoryRow = Omit<AuditRow, "report">;

/** Plano da conta, para mostrar só as correções que ele libera. Na dúvida, Grátis. */
async function planOf(user: { id: string; email?: string }): Promise<FixPlan> {
  if (!user.email) return "free";
  try {
    const billing = getBilling();
    const subject = await billing.resolveSubject(new Request("http://painel.local"), { id: user.id, email: user.email });
    return (await billing.planFor(subject)).plan.id;
  } catch (err) {
    console.error("[painel] não deu para ler o plano", err);
    return "free";
  }
}

/** Linha da nota ao longo do tempo (mais antiga à esquerda). */
function ScoreChart({ points }: { points: { score: number; at: string }[] }) {
  if (points.length < 2) return null;
  const w = 600, h = 140, pad = 10;
  const x = (i: number) => pad + (i * (w - 2 * pad)) / (points.length - 1);
  // Escala pelo intervalo das notas, para a variação aparecer mesmo quando é pequena.
  const scores = points.map((p) => p.score);
  const lo = Math.max(0, Math.min(...scores) - 10);
  const hi = Math.min(100, Math.max(...scores) + 10);
  const y = (s: number) => h - pad - ((s - lo) / Math.max(1, hi - lo)) * (h - 2 * pad);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="score-chart" role="img" aria-label="Evolução da nota">
      {[lo + (hi - lo) / 4, lo + (hi - lo) / 2, lo + (3 * (hi - lo)) / 4].map((g) => (
        <line key={g} x1={pad} x2={w - pad} y1={y(g)} y2={y(g)} className="grid" />
      ))}
      <path d={`${d} L${x(points.length - 1)},${h - pad} L${x(0)},${h - pad} Z`} className="area" />
      <path d={d} className="line" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.score)} r={3.5}>
          <title>{`${fmtDate(p.at)}: ${p.score}`}</title>
        </circle>
      ))}
    </svg>
  );
}

export default async function SitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUser();
  if (!supabase || !user) redirect("/entrar");

  const { data: site } = await supabase.from("sites").select("*").eq("id", id).maybeSingle<SiteRow>();
  if (!site) notFound();

  const [{ data: history }, { data: latestTwo }, plan] = await Promise.all([
    supabase
      .from("audits")
      .select("id, site_id, user_id, trigger, score, pages_crawled, critical_count, warning_count, notice_count, created_at")
      .eq("site_id", id)
      .order("created_at", { ascending: false })
      .limit(52),
    supabase.from("audits").select("*").eq("site_id", id).order("created_at", { ascending: false }).limit(2),
    planOf(user),
  ]);
  const rows = (history ?? []) as HistoryRow[];
  const [last, prev] = (latestTwo ?? []) as AuditRow[];
  const comparison = last && prev ? compareAudits(prev.report, last.report) : null;

  return (
    <section>
      <Link href="/painel" className="back">
        ← Meus sites
      </Link>
      <div className="app-head site-head">
        <div className="min-w-0">
          <p className="eyebrow">Site</p>
          <h1 className="r-host">{hostOf(site.url)}</h1>
          <p className="r-date">{site.url}</p>
        </div>
        <AuditForm initialUrl={site.url} label="Auditar agora" />
      </div>
      <div className="panel site-settings">
        <SiteToggles siteId={site.id} weekly={site.weekly_enabled} alerts={site.email_alerts} />
        <DeleteSiteButton siteId={site.id} />
      </div>

      {!last ? (
        <p className="r-empty">Nenhuma auditoria salva ainda. Clique em Auditar agora.</p>
      ) : (
        <>
          <div className="panel evolution">
            <div className="evo-head">
              <div>
                <p className="vlabel">Nota ao longo do tempo</p>
                <p className={`evo-score ${scoreTone(last.score)}`}>
                  <b>{last.score}</b>
                  <small>/100</small> <Delta value={prev ? last.score - prev.score : null} />
                </p>
              </div>
              <p className="r-date">Última auditoria em {fmtDate(last.created_at)}</p>
            </div>
            <ScoreChart points={[...rows].reverse().map((r) => ({ score: r.score, at: r.created_at }))} />
          </div>

          {comparison && (
            <div className="changes">
              <Box tone="bad" title="Novos" items={comparison.newIssues.map((i) => `${i.title} (${SEV_LABEL[i.severity]})`)} />
              <Box
                tone="mid"
                title="Pioraram"
                items={comparison.worsenedIssues.map((w) => `${w.issue.title}: ${w.previousCount} → ${w.issue.affectedUrls.length} páginas`)}
              />
              <Box tone="good" title="Resolvidos" items={comparison.resolvedIssues.map((i) => i.title)} />
            </div>
          )}

          <div className="site-report">
            <Report report={applyFixAccess(last.report, plan)} showHead={false} />
          </div>

          <h2 className="app-h2">Histórico</h2>
          <div className="table-wrap">
            <table className="history">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Nota</th>
                  <th>Críticos</th>
                  <th>Atenção</th>
                  <th>Páginas</th>
                  <th>Origem</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{fmtDate(r.created_at)}</td>
                    <td className={`score ${scoreTone(r.score)}`}>{r.score}</td>
                    <td>{r.critical_count}</td>
                    <td>{r.warning_count}</td>
                    <td>{r.pages_crawled}</td>
                    <td className="muted">{r.trigger === "scheduled" ? "semanal" : "manual"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function Box({ title, items, tone }: { title: string; items: string[]; tone: "good" | "mid" | "bad" }) {
  return (
    <div className={`panel change ${tone}`}>
      <p className="vlabel">
        {title} <b>{items.length}</b>
      </p>
      <ul>
        {items.slice(0, 8).map((t, i) => (
          <li key={i}>{t}</li>
        ))}
        {items.length === 0 && <li className="muted">Nada</li>}
        {items.length > 8 && <li className="muted">+ {items.length - 8} outros</li>}
      </ul>
    </div>
  );
}
