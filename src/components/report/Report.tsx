"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { AuditReport, Category, FixItem, FixPrompt, GeoSummary, Impact, Issue, LossRange, Severity } from "@/lib/report-types";
import { categoryLabel, impactLabel, isTemplateIssue, priorityRank, scoreBand } from "@/lib/report-meta";
import { LinkGraph } from "./LinkGraph";
import { computeImpact, countByImpact, estimateLoss } from "@/lib/loss";
import { applyMuted } from "@/lib/muted";
import { issuesByPage } from "@/lib/pages";
import { PRICES_USD } from "@/lib/billing/prices-usd";
import { PLANS } from "@/lib/billing/plans";
import { formatMoney, href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { trackClick } from "@/lib/track-client";

/*
 * Relatório da auditoria (/auditoria, /en/audit e painel), na direção "noite e papel":
 * cabeçalho noite (site, nota em anel, resumo do impacto, calculadora com os números do usuário) e
 * corpo papel (Comece por aqui, lista com filtros, dicas, acesso das IAs e próximo passo).
 * A mesma folha clara serve para imprimir ou salvar em PDF (@media print em app.css).
 */

const STARTER_PRICE = PLANS.starter.priceBRL;
const SEV_ORDER: Severity[] = ["critical", "warning", "notice"];
const IMPACT_ORDER: Impact[] = ["high", "medium", "low"];
/** A partir de quantas observações de impacto baixo elas viram um grupo recolhido. */
const GROUP_MIN = 4;
/** Linhas da lista de correções trancadas. */
const LOCKED_ROWS = 6;
/** Quantas páginas a visão por página mostra (o resto vai no CSV por página). */
const PAGES_SHOWN = 10;

type Row = Issue & { impact: Impact };
type Sort = "severity" | "impact";

const mid = (l: LossRange) => (l.minBRL + l.maxBRL) / 2;

const COPY = {
  pt: {
    money: (v: number) => `R$ ${Math.round(v).toLocaleString("pt-BR")}`,
    num: (v: number) => v.toLocaleString("pt-BR"),
    sev: { critical: "Crítico", warning: "Atenção", notice: "Observação" } as Record<Severity, string>,
    tip: "Dica",
    isNew: "Novo",
    tips: "Dicas",
    kind: { html: "Cole no HTML da página", file: "Arquivo novo", server: "Configuração do servidor", text: "Texto" } as Record<FixItem["kind"], string>,
    copy: "Copiar",
    copied: "Copiado",
    copiedLive: "Copiado para a área de transferência",
    copyAll: "Copiar todos",
    copyPrompt: "Copiar prompt",
    aiPrompts: "Prompts para IA",
    whichTool: "Para qual ferramenta",
    whatToDo: "O que fazer",
    unlockFrom: `Liberar no Starter, R$ ${STARTER_PRICE}/mês`,
    readyFix: "Correção pronta",
    moreItems: (n: number, pages: boolean) =>
      pages ? `E mais ${n} ${n === 1 ? "página" : "páginas"} com a mesma correção.` : `E mais ${n} ${n === 1 ? "trecho" : "trechos"}.`,
    affected: "Páginas afetadas",
    templateFix: (n: number) => `Correção de template: conserta ${n} páginas de uma vez`,
    evidence: "Prova (para repassar ao dev)",
    headerAbsent: "(ausente)",
    others: (n: number) => `+ ${n} outras`,
    eyebrow: "Relatório técnico",
    dateLocale: "pt-BR",
    pagesAnalyzed: (n: number) => `${n} ${n === 1 ? "página analisada" : "páginas analisadas"}`,
    coverageLimit: (c: number, s: number) => `${c} de ~${s} páginas: limite do seu plano`,
    coverageOf: (c: number, s: number) => `${c} de ~${s} páginas do sitemap`,
    healthy: (h: number, n: number) => `${h} de ${n} páginas sem problema grave (${Math.round((h / n) * 100)}%)`,
    covFailed: (n: number) => `${n} com erro ao abrir`,
    covRobots: (n: number) => `${n} bloqueada(s) pelo robots.txt`,
    covStop: { limit: "parou no limite do plano", time: "parou pelo tempo máximo", complete: "leu todas as páginas encontradas" } as Record<string, string>,
    covSpeed: { field: "velocidade: dados reais do Chrome (CrUX)", lab: "velocidade: teste de laboratório (Lighthouse)", none: "sem medição de velocidade" } as Record<string, string>,
    sample: "Relatório de exemplo · site fictício",
    checkSummary: (run: string, total: string) => `${run} de ${total} verificações concluídas`,
    checkCount: (run: string) => `${run} verificações concluídas`,
    skippedSpeed: (count: string) => `PageSpeed: ${count} verificações não executadas`,
    failedChecks: (count: string) => `${count} verificações com falha`,
    duration: (seconds: string) => `Duração: ${seconds} s`,
    seoScore: "Nota de SEO",
    geoMini: "Acesso técnico das IAs",
    losing: "Com os seus números, pode custar",
    perMonth: "/mês",
    lossNote: (a: string, b: string, v: string) => `Estimativa com os seus números: entre ${a} e ${b} por mês, cerca de ${v} visitas.`,
    noLoss: "Com os seus números, estes problemas não custam visitas.",
    impactTitle: "Problemas por impacto no tráfego",
    impactShort: { high: "alto", medium: "médio", low: "baixo" } as Record<Impact, string>,
    calcIntro: "Quer ver em reais? Coloque os números do seu negócio. A conta é feita aqui no navegador; não usamos médias de mercado.",
    calcVisits: "Visitas por mês",
    calcConv: "% de conversão",
    calcTicket: "Ticket médio (R$)",
    calcResult: (a: string, b: string) => `Com os seus números: entre ${a} e ${b} por mês.`,
    calcNone: "Com os seus números, estes problemas não custam visitas.",
    calcNote: "É uma estimativa, não uma medição.",
    startTitle: "Comece por aqui",
    startSub: "Os 3 problemas de maior impacto no tráfego.",
    sampleTitle: "Correção pronta de amostra",
    fixAll: `Corrigir tudo com o Starter, R$ ${STARTER_PRICE}/mês`,
    lockedHead: (n: number) => `${n} ${n === 1 ? "correção pronta está trancada" : "correções prontas estão trancadas"} no Grátis`,
    lockedSub: "Cada uma traz o código para colar em cada página afetada e prompts para a sua IA.",
    lockedMore: (n: number) => `+${n} ${n === 1 ? "problema" : "problemas"} com correção pronta`,
    areas: "Notas por área",
    found: "Problemas encontrados",
    sortedBy: {
      severity: "Ordenados por gravidade e, dentro dela, por impacto no tráfego.",
      impact: "Ordenados por impacto no tráfego e, dentro dele, por gravidade.",
    } as Record<Sort, string>,
    filterSev: "Gravidade",
    filterCat: "Área",
    allCats: "Todas as áreas",
    search: "Buscar",
    searchPh: "título ou endereço",
    sort: "Ordenar por",
    sortSev: "Gravidade",
    sortImpact: "Impacto",
    all: "Todos",
    empty: "Nenhum problema com esses filtros.",
    grouped: (n: number) => `${n} observações menores`,
    groupedSub: "Impacto baixo no tráfego. Abra para ver.",
    tipsTitle: "Dicas (não contam na nota)",
    tipsSub: "Boas práticas sem efeito comprovado no ranking. Vale ver, mas não tiram pontos.",
    pages: (n: number): string => (n === 1 ? "página" : "páginas"),
    fixReady: " · correção pronta",
    geo: {
      eyebrow: "Acesso técnico das IAs",
      title: "O que as IAs conseguem ler no site",
      text: "Conferimos robots.txt, llms.txt e dados estruturados. Não consultamos as IAs: isto mostra se o acesso técnico está liberado. As correções estão na lista, na área Busca com IA.",
      ready: "itens prontos",
      status: { pass: "Pronto", warn: "Parcial", fail: "Corrigir", unknown: "Sem dados" },
    },
    mute: "Silenciar neste site",
    unmute: "Voltar a mostrar",
    muteHint: "Some da lista, da nota e dos números só para você, neste site. Dá para desfazer em Silenciados.",
    muteFailed: "Não foi possível salvar. Tente de novo.",
    mutedTitle: (n: number) => `Silenciados (${n})`,
    mutedSub: "Não contam na nota nem nos números. Valem só para este site.",
    pagesTitle: "Páginas com mais problemas",
    pagesSub: "Os mesmos problemas da lista, agrupados por página. Abra uma página para ver quais são.",
    pagesUrl: "Página",
    pagesIssues: (n: number) => (n === 1 ? "1 problema" : `${n} problemas`),
    pagesMore: (n: number) => `E mais ${n} ${n === 1 ? "página" : "páginas"}. A lista completa sai no CSV por página, nos planos pagos.`,
    howScore: "Como a nota é calculada",
    howScoreHref: "/sobre#nota",
    next: "Próximo passo",
    nextItems: {
      monitor: "Monitorar toda semana",
      account: "Criar conta e guardar",
      print: "Imprimir ou salvar PDF",
    },
  },
  en: {
    /** valores guardados em reais, mostrados em dólar (ver USD_PER_BRL) */
    money: (v: number) => formatMoney(v, "en"),
    num: (v: number) => v.toLocaleString("en-US"),
    sev: { critical: "Critical", warning: "Warning", notice: "Notice" } as Record<Severity, string>,
    tip: "Tip",
    isNew: "New",
    tips: "Tips",
    kind: { html: "Paste into the page HTML", file: "New file", server: "Server configuration", text: "Text" } as Record<FixItem["kind"], string>,
    copy: "Copy",
    copied: "Copied",
    copiedLive: "Copied to clipboard",
    copyAll: "Copy all",
    copyPrompt: "Copy prompt",
    aiPrompts: "AI prompts",
    whichTool: "Which tool",
    whatToDo: "What to do",
    unlockFrom: `Unlock on Starter, $${PRICES_USD.starter.month}/mo`,
    readyFix: "Ready-made fix",
    moreItems: (n: number, pages: boolean) =>
      pages ? `And ${n} more ${n === 1 ? "page" : "pages"} with the same fix.` : `And ${n} more ${n === 1 ? "snippet" : "snippets"}.`,
    affected: "Affected pages",
    templateFix: (n: number) => `Template fix: fixes ${n} pages at once`,
    evidence: "Evidence (to forward to a dev)",
    headerAbsent: "(missing)",
    others: (n: number) => `+ ${n} more`,
    eyebrow: "Technical report",
    dateLocale: "en-US",
    pagesAnalyzed: (n: number) => `${n} ${n === 1 ? "page analyzed" : "pages analyzed"}`,
    coverageLimit: (c: number, s: number) => `${c} of ~${s} pages: your plan's limit`,
    coverageOf: (c: number, s: number) => `${c} of ~${s} pages in the sitemap`,
    healthy: (h: number, n: number) => `${h} of ${n} pages with no serious issue (${Math.round((h / n) * 100)}%)`,
    covFailed: (n: number) => `${n} failed to load`,
    covRobots: (n: number) => `${n} blocked by robots.txt`,
    covStop: { limit: "stopped at the plan limit", time: "stopped at the time limit", complete: "read every page found" } as Record<string, string>,
    covSpeed: { field: "speed: real Chrome user data (CrUX)", lab: "speed: lab test (Lighthouse)", none: "no speed measurement" } as Record<string, string>,
    sample: "Sample report · fictional website",
    checkSummary: (run: string, total: string) => `${run} of ${total} checks completed`,
    checkCount: (run: string) => `${run} checks completed`,
    skippedSpeed: (count: string) => `PageSpeed: ${count} checks skipped`,
    failedChecks: (count: string) => `${count} checks failed`,
    duration: (seconds: string) => `Duration: ${seconds} s`,
    seoScore: "SEO score",
    geoMini: "Technical AI access",
    losing: "With your numbers, it may cost",
    perMonth: "/mo",
    lossNote: (a: string, b: string, v: string) => `Estimate with your numbers: between ${a} and ${b} per month, about ${v} visits.`,
    noLoss: "With your numbers, these issues aren't costing you visits.",
    impactTitle: "Issues by impact on traffic",
    impactShort: { high: "high", medium: "medium", low: "low" } as Record<Impact, string>,
    calcIntro: "Want to see it in money? Enter your business numbers. The math runs here in your browser; we don't use market averages.",
    calcVisits: "Visits per month",
    calcConv: "Conversion %",
    calcTicket: "Average order (R$)",
    calcResult: (a: string, b: string) => `With your numbers: between ${a} and ${b} per month.`,
    calcNone: "With your numbers, these issues aren't costing you visits.",
    calcNote: "It's an estimate, not a measurement.",
    startTitle: "Start here",
    startSub: "The 3 issues with the highest impact on traffic.",
    sampleTitle: "Sample ready-made fix",
    fixAll: `Fix everything with Starter, $${PRICES_USD.starter.month}/mo`,
    lockedHead: (n: number) => `${n} ready-made ${n === 1 ? "fix is" : "fixes are"} locked on Free`,
    lockedSub: "Each one has the code to paste on every affected page and prompts for your AI.",
    lockedMore: (n: number) => `+${n} more ${n === 1 ? "issue" : "issues"} with a ready-made fix`,
    areas: "Scores by area",
    found: "Issues found",
    sortedBy: {
      severity: "Sorted by severity and, within it, by impact on traffic.",
      impact: "Sorted by impact on traffic and, within it, by severity.",
    } as Record<Sort, string>,
    filterSev: "Severity",
    filterCat: "Area",
    allCats: "All areas",
    search: "Search",
    searchPh: "title or URL",
    sort: "Sort by",
    sortSev: "Severity",
    sortImpact: "Impact",
    all: "All",
    empty: "No issues match these filters.",
    grouped: (n: number) => `${n} minor notices`,
    groupedSub: "Low impact on traffic. Open to see them.",
    tipsTitle: "Tips (don't count toward the score)",
    tipsSub: "Good practices with no proven effect on rankings. Worth a look, but they don't cost points.",
    pages: (n: number) => (n === 1 ? "page" : "pages"),
    fixReady: " · fix ready",
    geo: {
      eyebrow: "Technical AI access",
      title: "What AI tools can read on the site",
      text: "We check robots.txt, llms.txt and structured data. We don't query the AI tools: this shows whether technical access is open. The fixes are in the list, under AI search.",
      ready: "items ready",
      status: { pass: "Ready", warn: "Partial", fail: "Fix", unknown: "No data" },
    },
    mute: "Mute for this site",
    unmute: "Show again",
    muteHint: "Hides it from the list, the score and the numbers, for you only, on this site. Undo it under Muted.",
    muteFailed: "Couldn't save. Try again.",
    mutedTitle: (n: number) => `Muted (${n})`,
    mutedSub: "They don't count toward the score or the numbers. They apply to this site only.",
    pagesTitle: "Pages with the most issues",
    pagesSub: "The same issues as the list, grouped by page. Open a page to see which ones.",
    pagesUrl: "Page",
    pagesIssues: (n: number) => (n === 1 ? "1 issue" : `${n} issues`),
    pagesMore: (n: number) => `And ${n} more ${n === 1 ? "page" : "pages"}. The full list is in the by-page CSV, on the paid plans.`,
    howScore: "How the score is calculated",
    howScoreHref: "/en/about#score",
    next: "Next step",
    nextItems: {
      monitor: "Monitor every week",
      account: "Create an account and keep it",
      print: "Print or save as PDF",
    },
  },
};
type Copy = (typeof COPY)["pt"];

/** Botão de copiar; "Copiado" também é anunciado ao leitor de tela. */
function CopyButton({ text, label, t, ghost = false }: { text: string; label?: string; t: Copy; ghost?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <>
      <button type="button" className={`cb-btn${ghost ? " ghost" : ""}`} onClick={() => navigator.clipboard?.writeText(text).then(() => setDone(true))}>
        {done ? t.copied : (label ?? t.copy)}
      </button>
      <span className="sr-only" role="status">
        {done ? t.copiedLive : ""}
      </span>
    </>
  );
}

/** Um trecho de código em bloco escuro, com o botão Copiar no cabeçalho (não cobre o texto). */
function CodeBlock({ item, t }: { item: FixItem; t: Copy }) {
  return (
    <div className="r-code">
      <p className="r-code-head">
        <b>{item.label}</b>
      </p>
      {item.url && <p className="r-url">{item.url}</p>}
      <div className="codebox">
        <div className="codebox-head">
          <span>{t.kind[item.kind]}</span>
          <span className="cb-actions">
            <CopyButton text={item.code} t={t} />
          </span>
        </div>
        <pre tabIndex={0}>{item.code}</pre>
      </div>
    </div>
  );
}

/** Prompts por ferramenta, no padrão de abas (setas, Home e End). */
function Prompts({ prompts, t, id }: { prompts: FixPrompt[]; t: Copy; id: string }) {
  const [active, setActive] = useState(0);
  const p = prompts[Math.min(active, prompts.length - 1)];
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const keys: Record<string, number> = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: prompts.length - 1 };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const next = (keys[e.key] + prompts.length) % prompts.length;
    setActive(next);
    (e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next] ?? null)?.focus();
  };
  return (
    <div className="r-block">
      <p className="vlabel">{t.aiPrompts}</p>
      <div className="ptabs" role="tablist" aria-label={t.whichTool} onKeyDown={onKey}>
        {prompts.map((x, i) => (
          <button
            key={x.target}
            id={`${id}-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-controls={`${id}-panel`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div className="codebox" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${active}`}>
        <div className="codebox-head">
          <span>{p.label}</span>
          <span className="cb-actions">
            <CopyButton text={p.prompt} label={t.copyPrompt} t={t} />
          </span>
        </div>
        <pre tabIndex={0}>{p.prompt}</pre>
      </div>
    </div>
  );
}

/** Correção liberada: trechos, "Copiar todos" e os prompts. */
function FixView({ issue, t, id }: { issue: Issue; t: Copy; id: string }) {
  const fix = issue.fix!;
  const allPages = fix.items.length > 0 && fix.items.every((i) => i.url);
  return (
    <>
      <div className="r-block">
        <div className="r-fix-head">
          <p className="vlabel">{t.readyFix}</p>
          {fix.items.length > 1 && (
            <span className="cb-light">
              <CopyButton text={fix.items.map((i) => (i.url ? `<!-- ${i.url} -->\n${i.code}` : i.code)).join("\n\n")} label={t.copyAll} t={t} ghost />
            </span>
          )}
        </div>
        <p className="r-howto">{fix.howTo}</p>
        {fix.items.map((it, i) => (
          <CodeBlock key={i} item={it} t={t} />
        ))}
        {fix.moreItems > 0 && <p className="side-note">{t.moreItems(fix.moreItems, allPages)}</p>}
      </div>
      {fix.prompts.length > 0 && <Prompts prompts={fix.prompts} t={t} id={id} />}
    </>
  );
}

const LockIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="lock-ico">
    <rect x="5" y="11" width="14" height="10" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

/** Silenciar (ou voltar a mostrar) um aviso neste site; só aparece para o dono do site, logado. */
export type MuteAction = { muted: boolean; busy: boolean; failed: boolean; run: () => void };

function MuteButton({ action, t }: { action: MuteAction; t: Copy }) {
  return (
    <div className="r-block r-mute no-print">
      <button type="button" className="btn btn-ghost r-mute-btn" disabled={action.busy} onClick={action.run}>
        {action.muted ? t.unmute : t.mute}
      </button>
      {!action.muted && <p className="side-note">{t.muteHint}</p>}
      {action.failed && (
        <p className="side-note" role="alert">
          {t.muteFailed}
        </p>
      )}
    </div>
  );
}

function IssueBody({ issue, t, lang, mute }: { issue: Issue; t: Copy; lang: Lang; mute?: MuteAction }) {
  const fix = issue.fix;
  return (
    <div className="r-body">
      <p className="r-desc">{issue.description}</p>
      <div className="r-rec">
        <p className="vlabel">{t.whatToDo}</p>
        <p>{issue.recommendation}</p>
      </div>
      {fix?.locked && (
        <p className="r-lock-line">
          <LockIcon />
          <span>
            {fix.howTo}{" "}
            <Link href={href(lang, "pricing")} onClick={() => trackClick("unlock_click")}>
              {t.unlockFrom}
            </Link>
          </span>
        </p>
      )}
      {fix && !fix.locked && <FixView issue={issue} t={t} id={`pr-${issue.id}`} />}
      {issue.evidence && (
        <div className="r-block">
          <p className="vlabel">{t.evidence}</p>
          <pre className="r-evidence">
            {`${issue.evidence.url}\nHTTP ${issue.evidence.status}`}
            {issue.evidence.header && `\n${issue.evidence.header}: ${issue.evidence.value ?? t.headerAbsent}`}
            {issue.evidence.snippet && `\n${issue.evidence.snippet}`}
          </pre>
        </div>
      )}
      {issue.affectedUrls.length > 0 && (
        <div className="r-block">
          <p className="vlabel">{t.affected}</p>
          <ul className="r-urls">
            {issue.affectedUrls.slice(0, 10).map((u) => (
              <li key={u}>{u}</li>
            ))}
            {issue.affectedUrls.length > 10 && <li className="more">{t.others(issue.affectedUrls.length - 10)}</li>}
          </ul>
        </div>
      )}
      {mute && <MuteButton action={mute} t={t} />}
    </div>
  );
}

/** Número digitado (aceita vírgula decimal); vazio ou inválido = undefined. */
const parseNum = (v: string): number | undefined => {
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return v.trim() && Number.isFinite(n) && n >= 0 ? n : undefined;
};

/**
 * Calculadora da perda: só com os números do próprio usuário (sem médias de mercado).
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
  const field = (id: string, label: string, value: string, set: (x: string) => void, placeholder: string) => (
    <label htmlFor={id}>
      <span>{label}</span>
      <input id={id} inputMode="decimal" value={value} placeholder={placeholder} onChange={(e) => set(e.target.value)} />
    </label>
  );
  return (
    <div className="r-calc">
      <p className="r-note">{t.calcIntro}</p>
      <div className="r-calc-fields">
        {field("calc-v", t.calcVisits, visits, setVisits, "5000")}
        {field("calc-c", t.calcConv, conv, setConv, "2")}
        {field("calc-t", t.calcTicket, ticket, setTicket, "150")}
      </div>
      <p className="r-note r-calc-out" aria-live="polite">
        {total && (
          <>
            <b>{total.maxBRL > 0 ? t.calcResult(t.money(total.minBRL), t.money(total.maxBRL)) : t.calcNone}</b> {t.calcNote}
          </>
        )}
      </p>
    </div>
  );
}

/** Nota em anel; cor e rótulo da mesma tabela (scoreBand em report-meta.ts). */
function ScoreRing({ score, lang, t }: { score: number; lang: Lang; t: Copy }) {
  const band = scoreBand(score, lang);
  const r = 52;
  const len = 2 * Math.PI * r;
  return (
    <div className={`score-ring ${band.tone}`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={r} className="ring-bg" />
        <circle cx="60" cy="60" r={r} className="ring-fg" strokeDasharray={`${(len * score) / 100} ${len}`} />
      </svg>
      <p>
        <span className="sr-only">{t.seoScore}: </span>
        <b>{score}</b>
        <small>/100</small>
      </p>
      <span className="score-label">{band.label}</span>
    </div>
  );
}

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

/** Uma linha da lista: gravidade, título, páginas e o selo de impacto (ou o R$, com os números do usuário). */
function IssueRow({ issue, isOpen, onToggle, showLoss, t, lang, mute, isNew, template }: { template?: boolean; isNew?: boolean; issue: Row; isOpen: boolean; onToggle: () => void; showLoss: boolean; t: Copy; lang: Lang; mute?: MuteAction }) {
  const bodyId = `ib-${issue.id}`;
  return (
    <li className={`r-issue sev-${issue.advisory ? "tip" : issue.severity}${isOpen ? " open" : ""}`}>
      <button type="button" className="r-row" aria-expanded={isOpen} aria-controls={bodyId} onClick={onToggle}>
        <span className="r-sev">{issue.advisory ? t.tip : t.sev[issue.severity]}</span>
        <span className="r-title">
          <b>
            {issue.title}
            {isNew && <span className="r-new">{t.isNew}</span>}
          </b>
          <small>
            {categoryLabel(issue.category, lang)} · {issue.affectedUrls.length} {t.pages(issue.affectedUrls.length)}
            {issue.fix && !issue.fix.locked && t.fixReady}
            {template && <> · <span className="r-template">{t.templateFix(issue.affectedUrls.length)}</span></>}
          </small>
        </span>
        {showLoss && issue.loss && issue.loss.maxBRL > 0 ? (
          <span className="r-iloss">
            {t.money(mid(issue.loss))}
            <small>{t.perMonth}</small>
          </span>
        ) : (
          !issue.advisory && <span className={`r-imp imp-${issue.impact}`}>{impactLabel(issue.impact, lang)}</span>
        )}
        <svg className="r-chev" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div id={bodyId} hidden={!isOpen}>
        {isOpen && <IssueBody issue={issue} t={t} lang={lang} mute={mute} />}
      </div>
    </li>
  );
}

/** Impacto salvo, ou o calculado com a regra do servidor (relatório antigo sem impacto, ou crítico salvo como médio). */
const impactOf = (i: Issue, pages: number): Impact => (i.impact && i.severity !== "critical" ? i.impact : computeImpact(i, pages));

const bySeverity = (htmlPages: number) => (a: Row, b: Row) =>
  priorityRank(a, htmlPages) - priorityRank(b, htmlPages) ||
  IMPACT_ORDER.indexOf(a.impact) - IMPACT_ORDER.indexOf(b.impact) ||
  b.affectedUrls.length - a.affectedUrls.length;
const byImpact = (a: Row, b: Row) =>
  IMPACT_ORDER.indexOf(a.impact) - IMPACT_ORDER.indexOf(b.impact) ||
  SEV_ORDER.indexOf(a.severity) - SEV_ORDER.indexOf(b.severity) ||
  b.affectedUrls.length - a.affectedUrls.length;

export function Report({
  report: reportProp,
  isMock,
  actions,
  showHead = true,
  lang = reportProp.lang ?? "pt",
  newIssueIds,
}: {
  report: AuditReport;
  isMock?: boolean;
  /** botões do topo, ex: "Nova análise" (repetidos no próximo passo) */
  actions?: React.ReactNode;
  /** false quando a página já mostra o site e a data (ex: página do site no painel) */
  showHead?: boolean;
  /** idioma da interface (padrão: o do relatório) */
  lang?: Lang;
  /** ids dos problemas que não estavam na auditoria anterior (ganham o selo "Novo") */
  newIssueIds?: string[];
}) {
  const t = COPY[lang];
  const newIds = useMemo(() => new Set(newIssueIds ?? []), [newIssueIds]);
  // Silenciar muda a nota e as listas na hora, com a mesma conta do servidor (applyMuted); se o servidor recusar, nada muda
  const [override, setOverride] = useState<{ base: AuditReport; view: AuditReport } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const report = override && override.base === reportProp ? override.view : reportProp;
  const site = report.mutedSite;
  async function toggleMute(id: string, mute: boolean) {
    if (!site || busy) return;
    setBusy(id);
    setFailed(null);
    try {
      const res = await fetch("/api/sites/muted", {
        method: mute ? "POST" : "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ site, checkId: id, lang }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const ids = new Set((report.muted ?? []).map((i) => i.id));
      if (mute) ids.add(id);
      else ids.delete(id);
      setOverride({ base: reportProp, view: applyMuted(report, ids, site) });
      setOpen(null);
    } catch {
      setFailed(id);
    } finally {
      setBusy(null);
    }
  }
  const muteOf = (id: string, muted: boolean): MuteAction | undefined =>
    site ? { muted, busy: busy === id, failed: failed === id, run: () => void toggleMute(id, !muted) } : undefined;
  const [sev, setSev] = useState<Severity | "all">("all");
  const [cat, setCat] = useState<Category | "all">("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("severity");
  const [open, setOpen] = useState<string | null>(null);
  const host = report.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  // Relatórios antigos não têm impacto (ou salvaram crítico como médio): calcula aqui, com a mesma regra do servidor
  const all = useMemo<Row[]>(
    () => report.issues.map((i) => ({ ...i, impact: impactOf(i, report.pagesCrawled) })),
    [report.issues, report.pagesCrawled],
  );
  const mutedRows = useMemo<Row[]>(
    () => (report.muted ?? []).map((i) => ({ ...i, impact: impactOf(i, report.pagesCrawled) })),
    [report.muted, report.pagesCrawled],
  );
  const problems = useMemo(() => all.filter((i) => !i.advisory), [all]);
  const htmlPages = report.coverage?.crawled ?? 0;
  const tips = useMemo(() => all.filter((i) => i.advisory), [all]);
  const counts = useMemo(() => {
    const c: Record<Severity, number> = { critical: 0, warning: 0, notice: 0 };
    problems.forEach((i) => c[i.severity]++);
    return c;
  }, [problems]);
  const impacts = useMemo(() => countByImpact(problems), [problems]);
  const cats = useMemo(() => [...new Set(problems.map((i) => i.category))], [problems]);
  // Perda em R$ só com os números do usuário (relatórios antigos traziam médias de mercado: não mostra)
  const loss = report.loss?.assumptions?.provided ? report.loss : undefined;
  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      problems
        .filter((i) => (sev === "all" || i.severity === sev) && (cat === "all" || i.category === cat))
        .filter((i) => !q || i.title.toLowerCase().includes(q) || i.affectedUrls.some((u) => u.toLowerCase().includes(q)))
        .sort(sort === "impact" ? byImpact : bySeverity(htmlPages)),
    [problems, sev, cat, q, sort, htmlPages],
  );
  // observações de impacto baixo viram um grupo recolhido quando são muitas e não há filtro de gravidade nem busca
  const groupable = sev === "all" && !q && sort === "severity";
  const minor = groupable ? filtered.filter((i) => i.severity === "notice" && i.impact === "low") : [];
  const grouped = minor.length >= GROUP_MIN;
  const list = grouped ? filtered.filter((i) => !minor.includes(i)) : filtered;

  const top3 = useMemo(() => [...problems].sort(byImpact).slice(0, 3), [problems]);
  const sample = useMemo(() => problems.find((i) => i.fix && !i.fix.locked && i.fix.items.length > 0) ?? null, [problems]);
  const lockedIssues = useMemo(() => problems.filter((i) => i.fix?.locked).sort(byImpact), [problems]);
  const cov = report.coverage;
  const coverage =
    cov && cov.sitemapUrls > cov.crawled
      ? cov.crawled >= cov.limit
        ? t.coverageLimit(cov.crawled, cov.sitemapUrls)
        : t.coverageOf(cov.crawled, cov.sitemapUrls)
      : t.pagesAnalyzed(report.pagesCrawled);
  // Saúde das páginas: quantas não têm nenhum problema crítico ou de impacto alto.
  const healthy = useMemo(() => {
    const total = report.pagesCrawled;
    if (!total) return null;
    const hit = new Set<string>();
    for (const i of problems) {
      if (i.severity === "critical" || i.impact === "high") for (const u of i.affectedUrls ?? []) hit.add(u);
    }
    return { ok: Math.max(0, total - Math.min(hit.size, total)), total };
  }, [problems, report.pagesCrawled]);
  const pages = useMemo(() => issuesByPage(problems, report.url), [problems, report.url]);
  const renderRow = (issue: Row, muted: boolean) => (
    <IssueRow
      key={issue.id}
      issue={issue}
      isOpen={open === issue.id}
      onToggle={() => setOpen(open === issue.id ? null : issue.id)}
      showLoss={!!loss}
      t={t}
      lang={lang}
      mute={muteOf(issue.id, muted)}
      isNew={!muted && newIds.has(issue.id)}
      template={isTemplateIssue(issue.affectedUrls.length, htmlPages)}
    />
  );
  const row = (issue: Row) => renderRow(issue, false);
  const goTo = (id: string) => {
    setSev("all");
    setCat("all");
    setQuery("");
    setOpen(id);
    requestAnimationFrame(() => document.getElementById(`ib-${id}`)?.parentElement?.scrollIntoView({ block: "start" }));
  };
  const signup = `${href(lang, "login")}?${lang === "en" ? "mode=signup" : "modo=criar"}`;

  return (
    <div className="report">
      <header className="r-night">
        <div className="r-night-in">
          <div className="r-id">
            {showHead && (
              <>
                <p className="eyebrow">{t.eyebrow}</p>
                <h1 className="r-host">{host}</h1>
                <p className="r-date">
                  {new Date(report.scannedAt).toLocaleString(t.dateLocale, { dateStyle: "medium", timeStyle: "short", timeZone: "America/Sao_Paulo" })}
                </p>
              </>
            )}
            <ul className="r-badges">
              <li>{coverage}</li>
              {healthy && <li>{t.healthy(healthy.ok, healthy.total)}</li>}
              {cov?.stopReason && <li>{t.covStop[cov.stopReason]}</li>}
              {!!cov?.failed && <li>{t.covFailed(cov.failed)}</li>}
              {!!cov?.blockedByRobots && <li>{t.covRobots(cov.blockedByRobots)}</li>}
              {cov?.speedSource && <li>{t.covSpeed[cov.speedSource]}</li>}
              {!isMock && report.checksRun !== undefined && (
                <li>{report.checksTotal === undefined
                  ? t.checkCount(t.num(report.checksRun))
                  : t.checkSummary(t.num(report.checksRun), t.num(report.checksTotal))}</li>
              )}
              {!isMock && report.pageSpeed === false && report.checksTotal !== undefined && report.checksRun !== undefined &&
                report.checksTotal > report.checksRun + (report.checksFailed ?? 0) && (
                  <li>{t.skippedSpeed(t.num(report.checksTotal - report.checksRun - (report.checksFailed ?? 0)))}</li>
              )}
              {!isMock && !!report.checksFailed && <li>{t.failedChecks(t.num(report.checksFailed))}</li>}
              {!isMock && report.durationMs !== undefined && <li>{t.duration(t.num(Math.round(report.durationMs / 1000)))}</li>}
              {isMock && <li>{t.sample}</li>}
            </ul>
            {showHead && actions && <div className="r-actions no-print">{actions}</div>}
          </div>
          <div className="r-score">
            <ScoreRing score={report.score} lang={lang} t={t} />
            <Link className="r-how no-print" href={t.howScoreHref}>
              {t.howScore}
            </Link>
          </div>
          <div className="r-side">
            <p className="vlabel">{loss ? t.losing : t.impactTitle}</p>
            {loss ? (
              loss.maxBRL > 0 ? (
                <>
                  <p className="r-big">
                    {t.money(mid(loss))}
                    <small>{t.perMonth}</small>
                  </p>
                  <p className="r-note">{t.lossNote(t.money(loss.minBRL), t.money(loss.maxBRL), t.num(loss.visits))}</p>
                </>
              ) : (
                <p className="r-note">{t.noLoss}</p>
              )
            ) : (
              <ul className="r-imp-counts">
                {IMPACT_ORDER.map((k) => (
                  <li key={k} className={`imp-${k}`}>
                    <b className="num">{impacts[k]}</b>
                    <span>{t.impactShort[k]}</span>
                  </li>
                ))}
              </ul>
            )}
            <ul className="r-sev-counts">
              {SEV_ORDER.map((s) => (
                <li key={s} className={`sev-${s}`}>
                  <b className="num">{counts[s]}</b> {t.sev[s]}
                </li>
              ))}
              {tips.length > 0 && (
                <li className="sev-tip">
                  <b className="num">{tips.length}</b> {t.tips}
                </li>
              )}
            </ul>
            {report.geo && (
              <p className="r-geo-mini">
                <span>{t.geoMini}</span>
                <b className="num">
                  {report.geo.passed}/{report.geo.total}
                </b>
              </p>
            )}
          </div>
        </div>
        {!loss && problems.length > 0 && (
          <div className="r-night-calc no-print">
            <LossCalculator issues={problems} pages={report.pagesCrawled} t={t} lang={lang} />
          </div>
        )}
      </header>

      <div className="r-paper paper">
        {problems.length > 0 && (
          <section className="r-start" aria-labelledby="start-title">
            <div className="r-start-head">
              <h2 id="start-title" className="r-h2">
                {t.startTitle}
              </h2>
              <p>{t.startSub}</p>
            </div>
            <ol className="r-top3">
              {top3.map((i) => (
                <li key={i.id} className={`sev-${i.severity}`}>
                  <button type="button" onClick={() => goTo(i.id)}>
                    <span className={`r-imp imp-${i.impact}`}>{impactLabel(i.impact, lang)}</span>
                    <b>{i.title}</b>
                    <small>
                      {t.sev[i.severity]} · {i.affectedUrls.length} {t.pages(i.affectedUrls.length)}
                    </small>
                  </button>
                </li>
              ))}
            </ol>
            {sample && (
              <div className="r-sample">
                <p className="vlabel">{t.sampleTitle}</p>
                <h3>{sample.title}</h3>
                <FixView issue={sample} t={t} id="pr-sample" />
              </div>
            )}
            {lockedIssues.length > 0 && (
              <div className="r-locked-box">
                <div>
                  <p className="r-locked-title">
                    <LockIcon />
                    {t.lockedHead(lockedIssues.length)}
                  </p>
                  <p className="r-note">{t.lockedSub}</p>
                  {report.planAdvice?.headline && <p className="r-advice">{report.planAdvice.headline}</p>}
                  <ul className="r-locked-list">
                    {lockedIssues.slice(0, LOCKED_ROWS).map((i) => (
                      <li key={i.id}>
                        <span className={`r-dot sev-${i.severity}`} aria-hidden="true" />
                        <span>
                          {i.title}
                          <small>
                            {" "}
                            · {i.affectedUrls.length} {t.pages(i.affectedUrls.length)}
                          </small>
                        </span>
                      </li>
                    ))}
                    {lockedIssues.length > LOCKED_ROWS && <li className="more">{t.lockedMore(lockedIssues.length - LOCKED_ROWS)}</li>}
                  </ul>
                </div>
                <Link className="btn btn-solid btn-main no-print" href={href(lang, "pricing")} onClick={() => trackClick("unlock_click")}>
                  {t.fixAll}
                </Link>
              </div>
            )}
          </section>
        )}

        <section className="r-areas" aria-labelledby="areas-title">
          <h2 id="areas-title" className="r-h2">
            {t.areas}
          </h2>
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
        </section>

        <section aria-labelledby="issues-title">
          <div className="r-issues-head">
            <h2 id="issues-title" className="r-h2">
              {t.found} <span className="num">{problems.length}</span>
            </h2>
            <p>{t.sortedBy[sort]}</p>
          </div>
          <div className="r-tools no-print">
            <div className="r-sevs" role="group" aria-label={t.filterSev}>
              <button type="button" aria-pressed={sev === "all"} onClick={() => setSev("all")}>
                {t.all} <span className="num">{problems.length}</span>
              </button>
              {SEV_ORDER.map((s) => (
                <button key={s} type="button" aria-pressed={sev === s} disabled={counts[s] === 0} onClick={() => setSev(s)} className={`sev-${s}`}>
                  {t.sev[s]} <span className="num">{counts[s]}</span>
                </button>
              ))}
            </div>
            <label className="r-field">
              <span>{t.filterCat}</span>
              <select value={cat} onChange={(e) => setCat(e.target.value as Category | "all")}>
                <option value="all">{t.allCats}</option>
                {cats.map((c) => (
                  <option key={c} value={c}>
                    {categoryLabel(c, lang)}
                  </option>
                ))}
              </select>
            </label>
            <label className="r-field">
              <span>{t.sort}</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="severity">{t.sortSev}</option>
                <option value="impact">{t.sortImpact}</option>
              </select>
            </label>
            <label className="r-field r-search">
              <span>{t.search}</span>
              <input type="search" value={query} placeholder={t.searchPh} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>

          {filtered.length === 0 ? (
            <p className="r-empty" role="status">
              {t.empty}
            </p>
          ) : (
            list.length > 0 && <ul className="r-list">{list.map(row)}</ul>
          )}
          {grouped && (
            <details className="r-group">
              <summary>
                <b>{t.grouped(minor.length)}</b> <small>{t.groupedSub}</small>
              </summary>
              <ul className="r-list">{minor.map(row)}</ul>
            </details>
          )}
        </section>

        {pages.length > 0 && (
          <section aria-labelledby="pages-title">
            <div className="r-issues-head">
              <h2 id="pages-title" className="r-h2">
                {t.pagesTitle}
              </h2>
              <p>{t.pagesSub}</p>
            </div>
            <div className="table-wrap">
              <table className="r-pages">
                <thead>
                  <tr>
                    <th scope="col">{t.pagesUrl}</th>
                    {SEV_ORDER.map((s) => (
                      <th key={s} scope="col">
                        {t.sev[s]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pages.slice(0, PAGES_SHOWN).map((p) => (
                    <tr key={p.url}>
                      <td>
                        <details>
                          <summary>
                            {p.url.replace(/^https?:\/\//, "")} <small>({t.pagesIssues(p.issues.length)})</small>
                          </summary>
                          <ul>
                            {p.issues.map((i) => (
                              <li key={i.id}>
                                <button type="button" onClick={() => goTo(i.id)}>
                                  {i.title}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </details>
                      </td>
                      {SEV_ORDER.map((s) => (
                        <td key={s}>{p[s]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pages.length > PAGES_SHOWN && <p className="r-pages-more">{t.pagesMore(pages.length - PAGES_SHOWN)}</p>}
          </section>
        )}

        {report.competitorUnavailable && !report.competitor && (
          <section className="r-sec" aria-labelledby="comp-unavailable-title">
            <div className="r-sec-head">
              <h2 id="comp-unavailable-title">
                {lang === "en" ? "Competitor comparison unavailable" : "Comparação com concorrente indisponível"}
              </h2>
              <p className="r-sec-sub">
                {lang === "en"
                  ? "We completed your site's audit. Check the competitor's address and try the comparison again."
                  : "Concluímos a auditoria do seu site. Confira o endereço do concorrente e tente comparar de novo."}
              </p>
            </div>
          </section>
        )}

        {report.competitor && (
          <section className="r-sec" aria-labelledby="comp-title">
            <div className="r-sec-head">
              <h2 id="comp-title">{lang === "en" ? "Competitor comparison" : "Comparação com concorrente"}</h2>
              <p className="r-sec-sub">
                {lang === "en"
                  ? `Side-by-side against ${report.competitor.url} (${report.competitor.pagesCrawled} pages crawled).`
                  : `Lado a lado com ${report.competitor.url} (${report.competitor.pagesCrawled} páginas rastreadas).`}
              </p>
            </div>
            <div className="comp-cards">
              <div className="panel">
                <p className="vlabel">{lang === "en" ? "Your site" : "Seu site"}</p>
                <p className="comp-score"><b>{report.score}</b><small>/100</small></p>
              </div>
              <div className="panel">
                <p className="vlabel">{report.competitor.url}</p>
                <p className="comp-score"><b>{report.competitor.score}</b><small>/100</small></p>
              </div>
            </div>
            {(report.competitor.onlyYours.length > 0 || report.competitor.onlyTheirs.length > 0) && (
              <div className="comp-lists">
                <div className="panel">
                  <p className="vlabel">{lang === "en" ? "Only on your site" : "Só no seu site"}</p>
                  <ul className="r-urls">
                    {report.competitor.onlyYours.map((i) => <li key={i.id}>{i.title}</li>)}
                  </ul>
                </div>
                <div className="panel">
                  <p className="vlabel">{lang === "en" ? "Only on competitor" : "Só no concorrente"}</p>
                  <ul className="r-urls">
                    {report.competitor.onlyTheirs.map((i) => <li key={i.id}>{i.title}</li>)}
                  </ul>
                </div>
              </div>
            )}
          </section>
        )}

        {report.linkGraph && <LinkGraph graph={report.linkGraph} lang={lang} />}

        {mutedRows.length > 0 && (
          <section aria-labelledby="muted-title" className="no-print">
            <details className="r-group r-muted">
              <summary>
                <b id="muted-title">{t.mutedTitle(mutedRows.length)}</b> <small>{t.mutedSub}</small>
              </summary>
              <ul className="r-list">{mutedRows.map((i) => renderRow(i, true))}</ul>
            </details>
          </section>
        )}

        {tips.length > 0 && (
          <section aria-labelledby="tips-title">
            <div className="r-issues-head">
              <h2 id="tips-title" className="r-h2">
                {t.tipsTitle}
              </h2>
              <p>{t.tipsSub}</p>
            </div>
            <ul className="r-list">{tips.map(row)}</ul>
          </section>
        )}

        {report.geo && <GeoBlock geo={report.geo} lang={lang} />}

        <section className="r-next no-print" aria-labelledby="next-title">
          <h2 id="next-title" className="r-h2">
            {t.next}
          </h2>
          <div className="r-next-grid">
            {actions}
            <Link className="btn btn-ghost" href={href(lang, "pricing")}>
              {t.nextItems.monitor}
            </Link>
            {showHead && (
              <a className="btn btn-ghost" href={signup}>
                {t.nextItems.account}
              </a>
            )}
            <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
              {t.nextItems.print}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
