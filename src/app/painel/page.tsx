import Link from "next/link";
import { redirect } from "next/navigation";
import type { SiteRow } from "@/lib/history/save";
import { getCurrentUser } from "@/lib/supabase/server";
import { AuditForm } from "./components";
import { Delta, fmtDate, hostOf, scoreColor } from "./format";

export const dynamic = "force-dynamic";

type AuditSummary = { site_id: string; score: number; created_at: string; critical_count: number };

export default async function Painel() {
  const { supabase, user } = await getCurrentUser();
  if (!supabase || !user) redirect("/entrar");

  const [{ data: sites }, { data: audits }] = await Promise.all([
    supabase.from("sites").select("*").order("created_at", { ascending: true }),
    // Só o resumo; o relatório completo (jsonb) é lido na página do site.
    supabase.from("audits").select("site_id, score, created_at, critical_count").order("created_at", { ascending: false }).limit(1000),
  ]);

  const bySite = new Map<string, AuditSummary[]>();
  for (const a of (audits ?? []) as AuditSummary[]) {
    const list = bySite.get(a.site_id) ?? [];
    list.push(a);
    bySite.set(a.site_id, list);
  }

  return (
    <section className="mt-8">
      <h1 className="text-2xl font-semibold">Meus sites</h1>
      <div className="mt-4 rounded-lg border border-neutral-800 p-4">
        <p className="mb-3 text-sm text-neutral-400">Adicione um site para auditar agora e acompanhar toda semana.</p>
        <AuditForm />
      </div>

      {(sites ?? []).length === 0 ? (
        <p className="mt-8 text-neutral-500">Nenhum site ainda.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {((sites ?? []) as SiteRow[]).map((s) => {
            const list = bySite.get(s.id) ?? [];
            const [last, prev] = list;
            return (
              <li key={s.id}>
                <Link href={`/painel/sites/${s.id}`} className="flex items-center justify-between rounded-lg border border-neutral-800 p-4 hover:border-neutral-600">
                  <div>
                    <p className="font-medium">{hostOf(s.url)}</p>
                    <p className="text-sm text-neutral-500">
                      {last ? `Última auditoria ${fmtDate(last.created_at)}` : "Sem auditorias"} · {list.length} no histórico
                      {s.weekly_enabled ? " · semanal" : ""}
                    </p>
                  </div>
                  {last && (
                    <div className="text-right">
                      <p className={`text-3xl font-bold ${scoreColor(last.score)}`}>{last.score}</p>
                      <p className="text-sm"><Delta value={prev ? last.score - prev.score : null} /></p>
                    </div>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
