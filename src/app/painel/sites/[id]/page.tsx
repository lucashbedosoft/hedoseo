import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { compareAudits } from "@/lib/history/compare";
import type { AuditRow, SiteRow } from "@/lib/history/save";
import { getCurrentUser } from "@/lib/supabase/server";
import { AuditForm, DeleteSiteButton, SiteToggles } from "../../components";
import { Delta, fmtDate, hostOf, scoreColor } from "../../format";

export const dynamic = "force-dynamic";

const SEV = { critical: "text-red-400", warning: "text-amber-300", notice: "text-sky-300" } as const;
const SEV_LABEL = { critical: "crítico", warning: "aviso", notice: "nota" } as const;

type HistoryRow = Omit<AuditRow, "report">;

/** Linha da nota ao longo do tempo (mais antiga à esquerda). */
function ScoreChart({ points }: { points: { score: number; at: string }[] }) {
  if (points.length < 2) return null;
  const w = 600, h = 120, pad = 8;
  const x = (i: number) => pad + (i * (w - 2 * pad)) / (points.length - 1);
  const y = (s: number) => h - pad - (s / 100) * (h - 2 * pad);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-4 w-full" role="img" aria-label="Evolução da nota">
      <line x1={pad} x2={w - pad} y1={y(50)} y2={y(50)} stroke="#333" strokeDasharray="4 4" />
      <path d={d} fill="none" stroke="#e5e5e5" strokeWidth={2} />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.score)} r={3} fill="#e5e5e5">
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

  const [{ data: history }, { data: latestTwo }] = await Promise.all([
    supabase
      .from("audits")
      .select("id, site_id, user_id, trigger, score, pages_crawled, critical_count, warning_count, notice_count, created_at")
      .eq("site_id", id)
      .order("created_at", { ascending: false })
      .limit(52),
    supabase.from("audits").select("*").eq("site_id", id).order("created_at", { ascending: false }).limit(2),
  ]);
  const rows = (history ?? []) as HistoryRow[];
  const [last, prev] = (latestTwo ?? []) as AuditRow[];
  const comparison = last && prev ? compareAudits(prev.report, last.report) : null;

  return (
    <section className="mt-8">
      <Link href="/painel" className="text-sm text-neutral-400 hover:text-neutral-200">← Meus sites</Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{hostOf(site.url)}</h1>
          <p className="text-sm text-neutral-500">{site.url}</p>
        </div>
        <AuditForm initialUrl={site.url} label="Auditar agora" />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <SiteToggles siteId={site.id} weekly={site.weekly_enabled} alerts={site.email_alerts} />
        <DeleteSiteButton siteId={site.id} />
      </div>

      {!last ? (
        <p className="mt-10 text-neutral-500">Nenhuma auditoria salva ainda.</p>
      ) : (
        <>
          <div className="mt-8 flex items-end gap-4">
            <p className={`text-6xl font-bold ${scoreColor(last.score)}`}>{last.score}</p>
            <p className="pb-2 text-neutral-400">
              /100 · {fmtDate(last.created_at)} · {last.pages_crawled} páginas{" "}
              <Delta value={prev ? last.score - prev.score : null} />
            </p>
          </div>
          <ScoreChart points={[...rows].reverse().map((r) => ({ score: r.score, at: r.created_at }))} />

          {comparison && (
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              <Box title={`Novos (${comparison.newIssues.length})`} items={comparison.newIssues.map((i) => `${SEV_LABEL[i.severity]}: ${i.title}`)} />
              <Box title={`Pioraram (${comparison.worsenedIssues.length})`} items={comparison.worsenedIssues.map((w) => `${w.issue.title}: ${w.previousCount} → ${w.issue.affectedUrls.length}`)} />
              <Box title={`Resolvidos (${comparison.resolvedIssues.length})`} items={comparison.resolvedIssues.map((i) => i.title)} />
            </div>
          )}

          <h2 className="mt-10 text-lg font-semibold">Problemas na última auditoria</h2>
          <ul className="mt-4 space-y-3">
            {last.report.issues.map((i) => (
              <li key={i.id} className="rounded-lg border border-neutral-800 p-4">
                <p className={`text-xs uppercase ${SEV[i.severity]}`}>{SEV_LABEL[i.severity]} · {i.category}</p>
                <p className="mt-1 font-medium">{i.title} ({i.affectedUrls.length})</p>
                <p className="mt-2 text-sm text-neutral-300">→ {i.recommendation}</p>
              </li>
            ))}
          </ul>

          <h2 className="mt-10 text-lg font-semibold">Histórico</h2>
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-neutral-500">
              <tr><th className="py-2">Data</th><th>Nota</th><th>Críticos</th><th>Avisos</th><th>Páginas</th><th>Origem</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-neutral-800">
                  <td className="py-2">{fmtDate(r.created_at)}</td>
                  <td className={scoreColor(r.score)}>{r.score}</td>
                  <td>{r.critical_count}</td>
                  <td>{r.warning_count}</td>
                  <td>{r.pages_crawled}</td>
                  <td className="text-neutral-500">{r.trigger === "scheduled" ? "semanal" : "manual"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}

function Box({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-lg border border-neutral-800 p-4">
      <p className="text-sm font-medium">{title}</p>
      <ul className="mt-2 space-y-1 text-sm text-neutral-400">
        {items.slice(0, 8).map((t, i) => <li key={i}>{t}</li>)}
        {items.length === 0 && <li className="text-neutral-600">nada</li>}
      </ul>
    </div>
  );
}
