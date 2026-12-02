import Link from "next/link";
import { redirect } from "next/navigation";
import type { SiteRow } from "@/lib/history/save";
import { getCurrentUser } from "@/lib/supabase/server";
import { AuditForm } from "./components";
import { Delta, fmtDate, hostOf, scoreTone } from "./format";
import { planOf } from "./plan";

export const dynamic = "force-dynamic";

type AuditSummary = { site_id: string; score: number; created_at: string; critical_count: number };

export default async function Painel() {
  const { supabase, user } = await getCurrentUser();
  if (!supabase || !user) redirect("/entrar");

  const [{ data: sites }, { data: audits }, plan] = await Promise.all([
    supabase.from("sites").select("*").order("created_at", { ascending: true }),
    // Só o resumo; o relatório completo (jsonb) é lido na página do site.
    supabase.from("audits").select("site_id, score, created_at, critical_count").order("created_at", { ascending: false }).limit(1000),
    planOf(user),
  ]);
  const paid = plan !== "free";

  const bySite = new Map<string, AuditSummary[]>();
  for (const a of (audits ?? []) as AuditSummary[]) {
    const list = bySite.get(a.site_id) ?? [];
    list.push(a);
    bySite.set(a.site_id, list);
  }

  const list = (sites ?? []) as SiteRow[];

  return (
    <section>
      <div className="app-head">
        <p className="eyebrow">Painel</p>
        <h1>
          Meus <em>sites</em>
        </h1>
        <p className="sub">
          Cada site adicionado é auditado agora e guardado no histórico.{" "}
          {paid
            ? "Toda semana reauditamos seus sites e avisamos por e‑mail se a nota cair, surgir um erro crítico ou uma mudança atrapalhar a leitura por IAs."
            : "No Pro, reauditamos seus sites toda semana e avisamos por e‑mail quando uma atualização quebra o SEO ou a leitura por IAs."}
        </p>
      </div>

      <div className="panel add-site">
        <p className="vlabel">Adicionar um site</p>
        <AuditForm />
      </div>

      {list.length === 0 ? (
        <p className="r-empty">Nenhum site ainda. Adicione o primeiro acima.</p>
      ) : (
        <ul className="site-list">
          {list.map((s) => {
            const audits = bySite.get(s.id) ?? [];
            const [last, prev] = audits;
            return (
              <li key={s.id}>
                <Link href={`/painel/sites/${s.id}`} className="site-card">
                  <div className="min-w-0">
                    <p className="site-host">{hostOf(s.url)}</p>
                    <p className="site-meta">
                      {last ? `Última auditoria ${fmtDate(last.created_at)}` : "Sem auditorias"} · {audits.length} no histórico
                      {paid && s.weekly_enabled ? " · monitorado toda semana" : ""}
                      {last && last.critical_count > 0 ? ` · ${last.critical_count} críticos` : ""}
                    </p>
                  </div>
                  {last && (
                    <div className={`site-score ${scoreTone(last.score)}`}>
                      <b>{last.score}</b>
                      <Delta value={prev ? last.score - prev.score : null} />
                    </div>
                  )}
                  <svg className="site-arrow" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
