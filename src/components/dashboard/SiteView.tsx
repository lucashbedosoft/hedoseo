import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Report } from "@/components/report/Report";
import { diffAudits } from "@/lib/history/diff";
import type { AuditRow, SiteRow } from "@/lib/history/save";
import { getBilling } from "@/lib/billing";
import { EMPTY_BRAND } from "@/lib/branding";
import { mutedIdsFor, reportForOwner } from "@/lib/billing/muted-site";
import { PLANS } from "@/lib/billing/plans";
import { PRICES_USD } from "@/lib/billing/prices-usd";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { applyFixAccess } from "@/lib/plan-features";
import { getCurrentUser } from "@/lib/supabase/server";
import { AuditForm, BrandPrint, DeleteSiteButton, ShareReportButton, SiteToggles } from "./components";
import { Delta, fmtDate, hostOf, scoreTone } from "./format";
import { planOf } from "./plan";

type HistoryRow = Omit<AuditRow, "report">;

const COPY = {
  pt: {
    back: "← Meus sites",
    eyebrow: "Site",
    auditNow: "Auditar agora",
    weeklyLocked: "A reauditoria semanal com alerta por e‑mail faz parte dos planos pagos.",
    seePlans: (p: number) => `Ver planos a partir de R$ ${p}/mês`,
    empty: "Nenhuma auditoria salva ainda. Clique em Auditar agora.",
    overTime: "Nota ao longo do tempo",
    lastOn: (d: string) => `Última auditoria em ${d}`,
    chart: "Evolução da nota",
    newT: "Novos",
    worse: "Pioraram",
    vsPrev: "Comparado com a auditoria anterior",
    scoreChange: "Nota",
    nNew: (n: number) => (n === 1 ? "novo problema" : "novos problemas"),
    nFixed: (n: number) => (n === 1 ? "corrigido" : "corrigidos"),
    stillOpen: "ainda abertos",
    exportCsv: "Exportar CSV",
    exportPages: "CSV por página",
    exportLocked: "A exportação em CSV faz parte dos planos pagos.",
    exportUpgrade: "Assinar para exportar",
    pages: "páginas",
    resolved: "Resolvidos",
    history: "Histórico",
    cols: ["Data", "Nota", "Críticos", "Atenção", "Páginas", "Origem"],
    weekly: "semanal",
    manual: "manual",
    nothing: "Nada",
    others: (n: number) => `+ ${n} outros`,
  },
  en: {
    back: "← My sites",
    eyebrow: "Site",
    auditNow: "Audit now",
    weeklyLocked: "Weekly re-audits with email alerts are part of the paid plans.",
    seePlans: () => `See plans from $${PRICES_USD.starter.month}/mo`,
    empty: "No saved audits yet. Click Audit now.",
    overTime: "Score over time",
    lastOn: (d: string) => `Last audit on ${d}`,
    chart: "Score over time",
    newT: "New",
    worse: "Got worse",
    vsPrev: "Compared with the previous audit",
    scoreChange: "Score",
    nNew: (n: number) => (n === 1 ? "new issue" : "new issues"),
    nFixed: () => "fixed",
    stillOpen: "still open",
    exportCsv: "Export CSV",
    exportPages: "CSV by page",
    exportLocked: "CSV export is part of the paid plans.",
    exportUpgrade: "Upgrade to export",
    pages: "pages",
    resolved: "Resolved",
    history: "History",
    cols: ["Date", "Score", "Critical", "Warnings", "Pages", "Source"],
    weekly: "weekly",
    manual: "manual",
    nothing: "Nothing",
    others: (n: number) => `+ ${n} more`,
  },
};

/** Linha da nota ao longo do tempo (mais antiga à esquerda). */
function ScoreChart({ points, lang }: { points: { score: number; at: string }[]; lang: Lang }) {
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
    <svg viewBox={`0 0 ${w} ${h}`} className="score-chart" role="img" aria-label={COPY[lang].chart}>
      {[lo + (hi - lo) / 4, lo + (hi - lo) / 2, lo + (3 * (hi - lo)) / 4].map((g) => (
        <line key={g} x1={pad} x2={w - pad} y1={y(g)} y2={y(g)} className="grid" />
      ))}
      <path d={`${d} L${x(points.length - 1)},${h - pad} L${x(0)},${h - pad} Z`} className="area" />
      <path d={d} className="line" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.score)} r={3.5}>
          <title>{`${fmtDate(p.at, lang)}: ${p.score}`}</title>
        </circle>
      ))}
    </svg>
  );
}

/** Página de um site do painel, em /painel/sites/[id] e /en/dashboard/sites/[id]. */
export async function SiteView({ id, lang }: { id: string; lang: Lang }) {
  const t = COPY[lang];
  const { supabase, user } = await getCurrentUser();
  if (!supabase || !user) redirect(href(lang, "login"));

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
  // Avisos silenciados saem da nota e da lista; se o banco de cobrança falhar, o relatório aparece inteiro
  const accessible = last ? applyFixAccess(last.report, plan, lang) : null;
  let ownerReport = accessible;
  if (accessible) {
    try {
      ownerReport = await reportForOwner(getBilling(), user.id, accessible);
    } catch (err) {
      console.error("[painel] avisos silenciados indisponíveis", err);
    }
  }
  // Mesma lista de silenciados nos dois lados da comparação
  const comparison = last && prev ? diffAudits(prev.report, last.report, await mutedIdsFor(getBilling(), user.id, last.report.url)) : null;
  const initialBrand = PLANS[plan].limits.whiteLabel
    ? await getBilling().getBrand(user.id).catch(() => EMPTY_BRAND)
    : EMPTY_BRAND;

  return (
    <section>
      <Link href={href(lang, "dashboard")} className="back no-print">
        {t.back}
      </Link>
      <div className="app-head site-head">
        <div className="min-w-0">
          <p className="eyebrow">{t.eyebrow}</p>
          <h1 className="r-host">{hostOf(site.url)}</h1>
          <p className="r-date">{site.url}</p>
        </div>
        <AuditForm initialUrl={site.url} label={t.auditNow} lang={lang} />
      </div>
      <div className="panel site-settings no-print">
        {PLANS[plan].limits.weeklyReaudit ? (
          <SiteToggles siteId={site.id} weekly={site.weekly_enabled} alerts={site.email_alerts} lang={lang} />
        ) : (
          <p className="side-note">
            {t.weeklyLocked} <Link href={href(lang, "pricing")}>{t.seePlans(PLANS.starter.priceBRL)}</Link>
          </p>
        )}
        <DeleteSiteButton siteId={site.id} lang={lang} />
      </div>

      {!last ? (
        <p className="r-empty">{t.empty}</p>
      ) : (
        <>
          <div className="panel evolution">
            <div className="evo-head">
              <div>
                <p className="vlabel">{t.overTime}</p>
                <p className={`evo-score ${scoreTone(last.score)}`}>
                  <b>{last.score}</b>
                  <small>/100</small> <Delta value={prev ? last.score - prev.score : null} />
                </p>
              </div>
              <p className="r-date">{t.lastOn(fmtDate(last.created_at, lang))}</p>
            </div>
            <ScoreChart points={[...rows].reverse().map((r) => ({ score: r.score, at: r.created_at }))} lang={lang} />
          </div>

          {comparison && (
            <div className="panel diff">
              <p className="vlabel">{t.vsPrev}</p>
              <ul className="diff-stats">
                <li className={comparison.scoreDelta >= 0 ? "good" : "bad"}>
                  <b>
                    {comparison.previousScore} → {comparison.currentScore} <Delta value={comparison.scoreDelta} />
                  </b>
                  <span>{t.scoreChange}</span>
                </li>
                <li className="bad">
                  <b>{comparison.newIssues.length}</b>
                  <span>{t.nNew(comparison.newIssues.length)}</span>
                </li>
                <li className="good">
                  <b>{comparison.fixedIssues.length}</b>
                  <span>{t.nFixed(comparison.fixedIssues.length)}</span>
                </li>
                <li>
                  <b>{comparison.stillOpen}</b>
                  <span>{t.stillOpen}</span>
                </li>
              </ul>
              <div className="changes">
                <Box lang={lang} tone="bad" title={t.newT} items={comparison.newIssues.map((i) => issueLine(i, t.pages))} />
                <Box
                  lang={lang}
                  tone="mid"
                  title={t.worse}
                  items={comparison.worsened.map((w) => `${w.issue.id} · ${w.issue.title}: ${w.previousCount} → ${w.issue.affectedUrls.length} ${t.pages}`)}
                />
                <Box lang={lang} tone="good" title={t.resolved} items={comparison.fixedIssues.map((i) => issueLine(i, t.pages))} />
              </div>
            </div>
          )}

          {PLANS[plan].limits.whiteLabel && <BrandPrint site={hostOf(site.url)} date={fmtDate(last.created_at, lang)} initialBrand={initialBrand} lang={lang} />}

          <div className="export-csv no-print">
            <ShareReportButton auditId={last.id} initialToken={last.share_token ?? null} lang={lang} />
            {PLANS[plan].limits.csvExport ? (
              <>
                <a className="btn btn-ghost btn-auto" href={`/api/audits/${last.id}/export.csv?lang=${lang}`} download>
                  {t.exportCsv}
                </a>
                <a className="btn btn-ghost btn-auto" href={`/api/audits/${last.id}/export.csv?lang=${lang}&by=page`} download>
                  {t.exportPages}
                </a>
              </>
            ) : (
              <>
                <span className="btn btn-ghost btn-auto" aria-disabled="true">
                  {t.exportCsv}
                </span>
                <p className="side-note">
                  {t.exportLocked} <Link href={href(lang, "pricing")}>{t.exportUpgrade}</Link>
                </p>
              </>
            )}
          </div>

          <div className="site-report">
            <Report report={ownerReport ?? last.report} showHead={false} lang={lang} newIssueIds={comparison?.newIssues.map((i) => i.id)} />
          </div>

          <h2 className="app-h2">{t.history}</h2>
          <div className="table-wrap">
            <table className="history">
              <thead>
                <tr>
                  {t.cols.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{fmtDate(r.created_at, lang)}</td>
                    <td className={`score ${scoreTone(r.score)}`}>{r.score}</td>
                    <td>{r.critical_count}</td>
                    <td>{r.warning_count}</td>
                    <td>{r.pages_crawled}</td>
                    <td className="muted">{r.trigger === "scheduled" ? t.weekly : t.manual}</td>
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

const issueLine = (i: { id: string; title: string; affectedUrls: string[] }, pages: string) =>
  `${i.id} · ${i.title} (${i.affectedUrls.length} ${pages})`;

function Box({ title, items, tone, lang }: { title: string; items: string[]; tone: "good" | "mid" | "bad"; lang: Lang }) {
  return (
    <div className={`panel change ${tone}`}>
      <p className="vlabel">
        {title} <b>{items.length}</b>
      </p>
      <ul>
        {items.slice(0, 8).map((t, i) => (
          <li key={i}>{t}</li>
        ))}
        {items.length === 0 && <li className="muted">{COPY[lang].nothing}</li>}
        {items.length > 8 && <li className="muted">{COPY[lang].others(items.length - 8)}</li>}
      </ul>
    </div>
  );
}
