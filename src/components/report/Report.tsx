"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { AuditReport, FixItem, FixPrompt, GeoSummary, Impact, Issue, LossRange, Severity } from "@/lib/report-types";
import { categoryLabel, impactLabel, SEVERITY_META, scoreBand, severityLabel } from "@/lib/report-meta";
import { computeImpact, countByImpact, estimateLoss } from "@/lib/loss";
import { PLANS } from "@/lib/billing/plans";
import { formatMoney, href, toUSD } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { trackClick } from "@/lib/track-client";

const PRO = PLANS.pro.limits;
const STARTER_PRICE = PLANS.starter.priceBRL;

/** Bloco de GEO: o site está pronto para ser lido e citado por ChatGPT, Gemini, Claude e Perplexity? */
function GeoBlock({ geo, lang }: { geo: GeoSummary; lang: Lang }) {
  const g = COPY[lang].geo;
  return (
    <section className="r-geo" aria-labelledby="geo-title">
      <div className="r-geo-head">
        <div>
          <p className="vlabel">{g.eyebrow}</p>
          <h2 id="geo-title">{g.title}</h2>
          <p>{g.text}</p>
        </div>
        <p className="r-geo-score">
          <b>
            {geo.passed}
            <small>/{geo.total}</small>
          </b>
          <span>{g.ready}</span>
        </p>
      </div>
      <ul>
        {geo.items.map((i) => (
          <li key={i.id} className={`geo-${i.status}`}>
            <span className="geo-tag">{g.status[i.status]}</span>
            <div>
              <b>{i.label}</b>
              <p>{i.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const mid = (l: LossRange) => (l.minBRL + l.maxBRL) / 2;

const SEV_ORDER: Severity[] = ["critical", "warning", "notice"];
const IMPACT_ORDER: Impact[] = ["high", "medium", "low"];
/** cor do selo de impacto, nas classes de tom do visual (alto = vermelho, médio = âmbar, baixo = azul) */
const IMPACT_TONE: Record<Impact, string> = { high: "sev-critical", medium: "sev-warning", low: "sev-notice" };

const COPY = {
  pt: {
    money: (v: number) => `R$ ${Math.round(v).toLocaleString("pt-BR")}`,
    num: (v: number) => v.toLocaleString("pt-BR"),
    kind: { html: "Cole no HTML da página", file: "Arquivo novo", server: "Configuração do servidor", text: "Texto" } as Record<FixItem["kind"], string>,
    copy: "Copiar",
    copied: "Copiado",
    copyPrompt: "Copiar prompt",
    aiPrompts: "Prompts para IA",
    whichTool: "Para qual ferramenta",
    whatToDo: "O que fazer",
    unlockFrom: `Desbloquear a partir de R$\u00a0${STARTER_PRICE}/mês`,
    fixForMe: "Conserta pra mim",
    morePages: (n: number) => `E mais ${n} páginas com a mesma correção.`,
    affected: "Páginas afetadas",
    others: (n: number) => `+ ${n} outras`,
    eyebrow: "Relatório técnico",
    dateLocale: "pt-BR",
    pagesAnalyzed: (n: number) => `${n} ${n === 1 ? "página analisada" : "páginas analisadas"}`,
    sample: "dados de exemplo",
    seoScore: "Nota de SEO",
    losing: "Você pode estar perdendo",
    perMonth: "/mês",
    lossNote: (a: string, b: string, v: string) => `Estimativa com os seus números: entre ${a} e ${b} por mês, cerca de ${v} visitas.`,
    noLoss: "Não encontramos problemas que estejam custando visitas ao seu site.",
    impactTitle: "Impacto no tráfego",
    impactCount: (h: number, m: number, l: number) => `${h} de impacto alto · ${m} médio · ${l} baixo`,
    calcIntro: "Quer ver em reais? Coloque os números do seu negócio. A conta é feita aqui no navegador.",
    calcVisits: "Visitas por mês",
    calcConv: "% de conversão",
    calcTicket: "Ticket médio (R$)",
    calcResult: (a: string, b: string) => `Com os seus números: entre ${a} e ${b} por mês.`,
    calcNone: "Com os seus números, estes problemas não custam visitas.",
    calcNote: "É uma estimativa, não uma medição.",
    found: "Problemas encontrados",
    foundSub: "Em ordem de gravidade e, dentro dela, de impacto no tráfego. Abra um problema para ver a correção.",
    tipsTitle: "Dicas (não contam na nota)",
    tipsSub: "Boas práticas sem efeito comprovado no ranking. Vale ver, mas não tiram pontos.",
    filter: "Filtrar por gravidade",
    all: "Todos",
    lockedHead: (n: number) =>
      `${n} ${n === 1 ? "problema tem" : "problemas têm"} correção pronta nos planos pagos, a partir de R$\u00a0${STARTER_PRICE}/mês.`,
    lockedTail: "No Grátis, só uma melhoria simples vem com a correção, como amostra.",
    lockedItems: [
      "O código certo para colar em cada página afetada",
      "Prompts para editor de código, ChatGPT ou Gemini, servidor e textos",
      "Reauditoria semanal com alerta por e‑mail quando a nota cai",
      `No Pro, auditoria mais funda: até ${PRO.maxPagesPerAudit.toLocaleString("pt-BR")} páginas e ${PRO.crawl.maxDepth} níveis de links`,
    ],
    seeProShort: "Desbloquear correções",
    geo: {
      eyebrow: "GEO · Otimização para IAs",
      title: "O site está pronto para ChatGPT, Gemini e Claude?",
      text: "Conferimos se as IAs conseguem ler o site e entender quem você é. As correções de cada item estão na lista de problemas, na área Busca com IA.",
      ready: "itens prontos",
      status: { pass: "Pronto", warn: "Parcial", fail: "Corrigir", unknown: "Sem dados" },
    },
    empty: "Nenhum problema nesta gravidade.",
    pages: (n: number): string => (n === 1 ? "página" : "páginas"),
    fixReady: " · correção pronta",
  },
  en: {
    /** valores guardados em reais, mostrados em dólar (ver USD_PER_BRL) */
    money: (v: number) => formatMoney(v, "en"),
    num: (v: number) => v.toLocaleString("en-US"),
    kind: { html: "Paste into the page HTML", file: "New file", server: "Server configuration", text: "Text" } as Record<FixItem["kind"], string>,
    copy: "Copy",
    copied: "Copied",
    copyPrompt: "Copy prompt",
    aiPrompts: "AI prompts",
    whichTool: "Which tool",
    whatToDo: "What to do",
    unlockFrom: `Unlock from $${toUSD(STARTER_PRICE)}/mo`,
    fixForMe: "Fix it for me",
    morePages: (n: number) => `And ${n} more pages with the same fix.`,
    affected: "Affected pages",
    others: (n: number) => `+ ${n} more`,
    eyebrow: "Technical report",
    dateLocale: "en-US",
    pagesAnalyzed: (n: number) => `${n} ${n === 1 ? "page analyzed" : "pages analyzed"}`,
    sample: "sample data",
    seoScore: "SEO score",
    losing: "You may be losing",
    perMonth: "/mo",
    lossNote: (a: string, b: string, v: string) => `Estimate with your numbers: between ${a} and ${b} per month, about ${v} visits.`,
    noLoss: "We didn't find issues that are costing your site visits.",
    impactTitle: "Impact on traffic",
    impactCount: (h: number, m: number, l: number) => `${h} high impact · ${m} medium · ${l} low`,
    calcIntro: "Want to see it in money? Enter your business numbers. The math runs here in your browser.",
    calcVisits: "Visits per month",
    calcConv: "Conversion %",
    calcTicket: "Average order (R$)",
    calcResult: (a: string, b: string) => `With your numbers: between ${a} and ${b} per month.`,
    calcNone: "With your numbers, these issues aren't costing you visits.",
    calcNote: "It's an estimate, not a measurement.",
    found: "Issues found",
    foundSub: "Ordered by severity and, within it, by impact on traffic. Open an issue to see the fix.",
    tipsTitle: "Tips (don't count toward the score)",
    tipsSub: "Good practices with no proven effect on rankings. Worth a look, but they don't cost points.",
    filter: "Filter by severity",
    all: "All",
    lockedHead: (n: number) =>
      `${n} ${n === 1 ? "issue has" : "issues have"} a ready-made fix on the paid plans, from $${toUSD(STARTER_PRICE)}/mo.`,
    lockedTail: "On Free, only one simple improvement comes with its fix, as a sample.",
    lockedItems: [
      "The right code to paste on every affected page",
      "Prompts for your code editor, ChatGPT or Gemini, server and copy",
      "Weekly re-audits with an email alert when the score drops",
      `On Pro, deeper audits: up to ${PRO.maxPagesPerAudit.toLocaleString("en-US")} pages and ${PRO.crawl.maxDepth} link levels`,
    ],
    seeProShort: "Unlock fixes",
    geo: {
      eyebrow: "GEO · AI optimization",
      title: "Is the site ready for ChatGPT, Gemini and Claude?",
      text: "We check whether AI tools can read the site and understand who you are. The fix for each item is in the issue list, under AI search.",
      ready: "items ready",
      status: { pass: "Ready", warn: "Partial", fail: "Fix", unknown: "No data" },
    },
    empty: "No issues at this severity.",
    pages: (n: number) => (n === 1 ? "page" : "pages"),
    fixReady: " · fix ready",
  },
};
type Copy = (typeof COPY)["pt"];

function CopyButton({ text, label, t }: { text: string; label?: string; t: Copy }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="pcopy"
      onClick={() => navigator.clipboard?.writeText(text).then(() => setDone(true))}
    >
      {done ? t.copied : (label ?? t.copy)}
    </button>
  );
}

function Prompts({ prompts, t }: { prompts: FixPrompt[]; t: Copy }) {
  const [active, setActive] = useState(0);
  const p = prompts[Math.min(active, prompts.length - 1)];
  return (
    <div className="r-block">
      <p className="vlabel">{t.aiPrompts}</p>
      <div className="ptabs" role="tablist" aria-label={t.whichTool}>
        {prompts.map((x, i) => (
          <button key={x.target} type="button" role="tab" aria-selected={i === active} onClick={() => setActive(i)}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="pbox">
        <pre tabIndex={0} role="tabpanel" aria-label={p.label}>
          {p.prompt}
        </pre>
        <CopyButton text={p.prompt} label={t.copyPrompt} t={t} />
      </div>
    </div>
  );
}

function IssueBody({ issue, t, lang }: { issue: Issue; t: Copy; lang: Lang }) {
  const fix = issue.fix;
  return (
    <div className="r-body">
      <p className="r-desc">{issue.description}</p>
      <div className="r-rec">
        <p className="vlabel">{t.whatToDo}</p>
        <p>{issue.recommendation}</p>
      </div>

      {fix?.locked && (
        <div className="locked r-locked">
          <div className="locked-lines" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
          <p>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="5" y="11" width="14" height="10" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            <span>
              {fix.howTo}{" "}
              <Link href={href(lang, "pricing")} onClick={() => trackClick("unlock_click")}>
                {t.unlockFrom}
              </Link>
            </span>
          </p>
        </div>
      )}

      {fix && !fix.locked && (
        <>
          <div className="r-block">
            <p className="vlabel">{t.fixForMe}</p>
            <p className="r-howto">{fix.howTo}</p>
            {fix.items.map((it, i) => (
              <div className="r-code" key={i}>
                <p className="r-code-head">
                  <b>{it.label}</b>
                  <span>{t.kind[it.kind]}</span>
                </p>
                {it.url && <p className="r-url">{it.url}</p>}
                <div className="pbox">
                  <pre tabIndex={0}>{it.code}</pre>
                  <CopyButton text={it.code} t={t} />
                </div>
              </div>
            ))}
            {fix.moreItems > 0 && <p className="side-note">{t.morePages(fix.moreItems)}</p>}
          </div>
          {fix.prompts.length > 0 && <Prompts prompts={fix.prompts} t={t} />}
        </>
      )}

      <div className="r-block">
        <p className="vlabel">{t.affected}</p>
        <ul className="r-urls">
          {issue.affectedUrls.slice(0, 10).map((u) => (
            <li key={u}>{u}</li>
          ))}
          {issue.affectedUrls.length > 10 && <li className="more">{t.others(issue.affectedUrls.length - 10)}</li>}
        </ul>
      </div>
    </div>
  );
}

/** Número digitado (aceita vírgula decimal); vazio ou inválido = undefined. */
const parseNum = (v: string): number | undefined => {
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return v.trim() && Number.isFinite(n) && n >= 0 ? n : undefined;
};

/**
 * Calculadora da perda: só com os números do próprio usuário (decisão do dono: sem médias de mercado).
 * Roda no navegador com a mesma conta do servidor (estimateLoss em loss.ts).
 */
function LossCalculator({ issues, pages, t, lang }: { issues: Issue[]; pages: number; t: Copy; lang: Lang }) {
  const [visits, setVisits] = useState("");
  const [conv, setConv] = useState("");
  const [ticket, setTicket] = useState("");
  const v = parseNum(visits);
  const c = parseNum(conv);
  const k = parseNum(ticket);
  const total = useMemo(
    () => estimateLoss(issues, pages, { monthlyVisits: v, conversionRate: c === undefined ? undefined : c / 100, averageTicketBRL: k }, lang).total,
    [issues, pages, v, c, k, lang],
  );
  const field = (label: string, value: string, set: (x: string) => void, placeholder: string) => (
    <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
      <span>{label}</span>
      <input
        inputMode="decimal"
        value={value}
        placeholder={placeholder}
        onChange={(e) => set(e.target.value)}
        style={{ width: "100%", padding: "6px 8px", border: "1px solid rgba(255,255,255,0.18)", background: "transparent", color: "inherit", font: "inherit" }}
      />
    </label>
  );
  return (
    <div style={{ marginTop: 14 }}>
      <p className="r-note">{t.calcIntro}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 8 }}>
        {field(t.calcVisits, visits, setVisits, "5000")}
        {field(t.calcConv, conv, setConv, "2")}
        {field(t.calcTicket, ticket, setTicket, "150")}
      </div>
      {total && (
        <p className="r-note" aria-live="polite">
          <b>{total.maxBRL > 0 ? t.calcResult(t.money(total.minBRL), t.money(total.maxBRL)) : t.calcNone}</b> {t.calcNote}
        </p>
      )}
    </div>
  );
}

/** Uma linha da lista: gravidade, título, páginas e o selo de impacto (ou o R$, com os números do usuário). */
function IssueRow({
  issue,
  isOpen,
  onToggle,
  showLoss,
  t,
  lang,
}: {
  issue: Issue & { impact: Impact };
  isOpen: boolean;
  onToggle: () => void;
  showLoss: boolean;
  t: Copy;
  lang: Lang;
}) {
  return (
    <li className={`r-issue sev-${issue.severity}${isOpen ? " open" : ""}`}>
      <button type="button" className="r-row" aria-expanded={isOpen} onClick={onToggle}>
        <span className="r-sev">{severityLabel(issue.severity, lang)}</span>
        <span className="r-title">
          <b>{issue.title}</b>
          <small>
            {categoryLabel(issue.category, lang)} · {issue.affectedUrls.length} {t.pages(issue.affectedUrls.length)}
            {issue.fix && !issue.fix.locked && t.fixReady}
          </small>
        </span>
        {showLoss && issue.loss && issue.loss.maxBRL > 0 ? (
          <span className="r-iloss">
            {t.money(mid(issue.loss))}
            <small>{t.perMonth}</small>
          </span>
        ) : (
          !issue.advisory && (
            <span className={`r-sev ${IMPACT_TONE[issue.impact]}`} style={{ width: "auto", marginLeft: "auto" }}>
              {impactLabel(issue.impact, lang)}
            </span>
          )
        )}
        <svg className="r-chev" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {isOpen && <IssueBody issue={issue} t={t} lang={lang} />}
    </li>
  );
}

/**
 * Relatório completo no visual da home: nota, impacto dos problemas (ou perda em R$, só com os
 * números do usuário), categorias, a lista de problemas com a correção pronta e os prompts (ou o
 * aviso de que estão no Pro) e, à parte, as dicas que não contam na nota.
 */
export function Report({
  report,
  isMock,
  actions,
  showHead = true,
  lang = report.lang ?? "pt",
}: {
  report: AuditReport;
  isMock?: boolean;
  /** botões do topo, ex: "Nova análise" */
  actions?: React.ReactNode;
  /** false quando a página já mostra o site e a data (ex: página do site no painel) */
  showHead?: boolean;
  /** idioma da interface (padrão: o do relatório) */
  lang?: Lang;
}) {
  const t = COPY[lang];
  const [filter, setFilter] = useState<Severity | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const host = report.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  // Relatórios antigos não têm impacto: calcula aqui, com a mesma regra do servidor
  const all = useMemo(
    () => report.issues.map((i) => ({ ...i, impact: i.impact ?? computeImpact(i, report.pagesCrawled) })),
    [report.issues, report.pagesCrawled],
  );
  const problems = useMemo(() => all.filter((i) => !i.advisory), [all]);
  const tips = useMemo(() => all.filter((i) => i.advisory), [all]);
  const counts = useMemo(() => {
    const c: Record<Severity, number> = { critical: 0, warning: 0, notice: 0 };
    problems.forEach((i) => c[i.severity]++);
    return c;
  }, [problems]);
  const byImpact = useMemo(() => countByImpact(problems), [problems]);
  // Perda em R$ só com os números do usuário (relatórios antigos traziam médias de mercado: não mostra)
  const loss = report.loss?.assumptions?.provided ? report.loss : undefined;
  const visible = useMemo(
    () =>
      problems
        .filter((i) => filter === "all" || i.severity === filter)
        .sort(
          (a, b) =>
            SEVERITY_META[a.severity].order - SEVERITY_META[b.severity].order ||
            IMPACT_ORDER.indexOf(a.impact) - IMPACT_ORDER.indexOf(b.impact) ||
            b.affectedUrls.length - a.affectedUrls.length,
        ),
    [problems, filter],
  );
  const locked = problems.filter((i) => i.fix?.locked).length;
  const band = scoreBand(report.score, lang);

  return (
    <div className="report">
      {showHead && (
      <div className="r-head">
        <div className="min-w-0">
          <p className="eyebrow">{t.eyebrow}</p>
          <h1 className="r-host">{host}</h1>
          <p className="r-date">
            {new Date(report.scannedAt).toLocaleString(t.dateLocale, { dateStyle: "medium", timeStyle: "short", timeZone: "America/Sao_Paulo" })}
            {" · "}
            {t.pagesAnalyzed(report.pagesCrawled)}
            {isMock && <span className="soon">{t.sample}</span>}
          </p>
        </div>
        {actions && <div className="r-actions">{actions}</div>}
      </div>
      )}

      <div className="r-summary">
        <div className={`r-card r-score ${band.tone}`}>
          <p className="vlabel">{t.seoScore}</p>
          <p className="r-big">
            {report.score}
            <small>/100</small>
          </p>
          <p className="r-tone">{band.label}</p>
          <div className="r-meter" aria-hidden="true">
            <i style={{ width: `${report.score}%` }} />
          </div>
        </div>

        {loss ? (
          <div className="r-card r-loss">
            <p className="vlabel">{t.losing}</p>
            {loss.maxBRL > 0 ? (
              <>
                <p className="r-big">
                  {t.money(mid(loss))}
                  <small>{t.perMonth}</small>
                </p>
                <p className="r-note">{t.lossNote(t.money(loss.minBRL), t.money(loss.maxBRL), t.num(loss.visits))}</p>
              </>
            ) : (
              <p className="r-note">{t.noLoss}</p>
            )}
          </div>
        ) : (
          <div className="r-card r-loss">
            <p className="vlabel">{t.impactTitle}</p>
            <p className="r-note" style={{ marginTop: 8, fontSize: 16 }}>
              <b>{t.impactCount(byImpact.high, byImpact.medium, byImpact.low)}</b>
            </p>
            {problems.length > 0 && <LossCalculator issues={problems} pages={report.pagesCrawled} t={t} lang={lang} />}
          </div>
        )}

        <div className="r-card r-counts">
          {SEV_ORDER.map((s) => (
            <p key={s} className={`sev-${s}`}>
              <b>{counts[s]}</b>
              <span>{severityLabel(s, lang)}</span>
            </p>
          ))}
        </div>
      </div>

      <div className="r-cats">
        {report.categories.map((c) => (
          <div key={c.category} className={`r-cat ${scoreBand(c.score).tone}`}>
            <p>
              <span>{categoryLabel(c.category, lang)}</span>
              <b>{c.score}</b>
            </p>
            <div className="r-meter" aria-hidden="true">
              <i style={{ width: `${c.score}%` }} />
            </div>
          </div>
        ))}
      </div>

      {report.geo && <GeoBlock geo={report.geo} lang={lang} />}

      <div className="r-issues-head">
        <div>
          <h2>{t.found}</h2>
          <p>{t.foundSub}</p>
        </div>
        <div className="ptabs" role="tablist" aria-label={t.filter}>
          <button type="button" role="tab" aria-selected={filter === "all"} onClick={() => setFilter("all")}>
            {t.all} {problems.length}
          </button>
          {SEV_ORDER.map((s) => (
            <button key={s} type="button" role="tab" aria-selected={filter === s} onClick={() => setFilter(s)}>
              {severityLabel(s, lang)} {counts[s]}
            </button>
          ))}
        </div>
      </div>

      {locked > 0 && (
        <div className="r-upsell">
          <div>
            <p>
              <b>{t.lockedHead(locked)}</b> {t.lockedTail}
            </p>
            <ul>
              {t.lockedItems.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
          <Link className="btn btn-solid" href={href(lang, "pricing")} onClick={() => trackClick("unlock_click")}>
            {t.seeProShort}
          </Link>
        </div>
      )}

      {visible.length === 0 ? (
        <p className="r-empty">{t.empty}</p>
      ) : (
        <ul className="r-list">
          {visible.map((issue) => (
            <IssueRow
              key={issue.id}
              issue={issue}
              isOpen={open === issue.id}
              onToggle={() => setOpen(open === issue.id ? null : issue.id)}
              showLoss={!!loss}
              t={t}
              lang={lang}
            />
          ))}
        </ul>
      )}

      {tips.length > 0 && (
        <>
          <div className="r-issues-head">
            <div>
              <h2>{t.tipsTitle}</h2>
              <p>{t.tipsSub}</p>
            </div>
          </div>
          <ul className="r-list">
            {tips.map((issue) => (
              <IssueRow
                key={issue.id}
                issue={issue}
                isOpen={open === issue.id}
                onToggle={() => setOpen(open === issue.id ? null : issue.id)}
                showLoss={false}
                t={t}
                lang={lang}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
