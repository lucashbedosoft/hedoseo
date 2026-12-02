import Link from "next/link";
import { redirect } from "next/navigation";
import type { SiteRow } from "@/lib/history/save";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { getCurrentUser } from "@/lib/supabase/server";
import { AuditForm } from "./components";
import { Delta, fmtDate, hostOf, scoreTone } from "./format";
import { planOf } from "./plan";

type AuditSummary = { site_id: string; score: number; created_at: string; critical_count: number };

const COPY = {
  pt: {
    eyebrow: "Painel",
    title: <>Meus <em>sites</em></>,
    sub: "Cada site adicionado é auditado agora e guardado no histórico.",
    subPaid:
      "Toda semana reauditamos seus sites e avisamos por e‑mail se a nota cair, surgir um erro crítico ou uma mudança atrapalhar a leitura por IAs.",
    subFree: "No Pro, reauditamos seus sites toda semana e avisamos por e‑mail quando uma atualização quebra o SEO ou a leitura por IAs.",
    add: "Adicionar um site",
    empty: "Nenhum site ainda. Adicione o primeiro acima.",
    last: (d: string) => `Última auditoria ${d}`,
    none: "Sem auditorias",
    inHistory: (n: number) => `${n} no histórico`,
    weekly: " · monitorado toda semana",
    critical: (n: number) => ` · ${n} críticos`,
  },
  en: {
    eyebrow: "Dashboard",
    title: <>My <em>sites</em></>,
    sub: "Every site you add is audited right away and saved to your history.",
    subPaid:
      "Every week we re-audit your sites and email you if the score drops, a critical error shows up or a change makes your site harder for AI tools to read.",
    subFree: "On Pro, we re-audit your sites every week and email you when an update breaks your SEO or how AI tools read it.",
    add: "Add a site",
    empty: "No sites yet. Add your first one above.",
    last: (d: string) => `Last audit ${d}`,
    none: "No audits",
    inHistory: (n: number) => `${n} in history`,
    weekly: " · monitored weekly",
    critical: (n: number) => ` · ${n} critical`,
  },
};

/** Lista de sites da conta, em /painel e /en/dashboard. */
export async function DashboardHome({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const { supabase, user } = await getCurrentUser();
  if (!supabase || !user) redirect(href(lang, "login"));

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
  const base = href(lang, "dashboard");

  return (
    <section>
      <div className="app-head">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1>{t.title}</h1>
        <p className="sub">
          {t.sub} {paid ? t.subPaid : t.subFree}
        </p>
      </div>

      <div className="panel add-site">
        <p className="vlabel">{t.add}</p>
        <AuditForm lang={lang} />
      </div>

      {list.length === 0 ? (
        <p className="r-empty">{t.empty}</p>
      ) : (
        <ul className="site-list">
          {list.map((s) => {
            const audits = bySite.get(s.id) ?? [];
            const [last, prev] = audits;
            return (
              <li key={s.id}>
                <Link href={`${base}/sites/${s.id}`} className="site-card">
                  <div className="min-w-0">
                    <p className="site-host">{hostOf(s.url)}</p>
                    <p className="site-meta">
                      {last ? t.last(fmtDate(last.created_at, lang)) : t.none} · {t.inHistory(audits.length)}
                      {paid && s.weekly_enabled ? t.weekly : ""}
                      {last && last.critical_count > 0 ? t.critical(last.critical_count) : ""}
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
