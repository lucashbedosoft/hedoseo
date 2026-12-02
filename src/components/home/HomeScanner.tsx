"use client";

import { useEffect, useRef, useState } from "react";
import { PLANS } from "@/lib/billing/plans";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import type { ChecklistItem, ChecklistStatus, FixPrompt, FreeAuditPreview, PreviewIssue, Severity } from "@/lib/report-types";

/** Erro como a API devolve (ver src/lib/audit-errors.ts e crawler/access-error.ts). */
interface ScanError {
  title: string;
  error: string;
  hint?: string;
  technical?: string;
}

type State =
  | { phase: "idle" }
  | { phase: "scanning"; host: string }
  | { phase: "done"; data: FreeAuditPreview }
  | { phase: "error"; err: ScanError };

const ORDER: Record<ChecklistStatus, number> = { fail: 0, warn: 1, pass: 2 };

const nf = (lang: Lang) => (lang === "en" ? "en-US" : "pt-BR");
const money2 = (lang: Lang, n: number) =>
  lang === "en"
    ? n.toLocaleString("en-US", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const money0 = (lang: Lang, n: number) =>
  lang === "en"
    ? Math.round(n).toLocaleString("en-US", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })
    : `R$ ${Math.round(n).toLocaleString("pt-BR")}`;
const plural = (lang: Lang, n: number, one: string, many: string) => `${n.toLocaleString(nf(lang))} ${n === 1 ? one : many}`;

/** Todo o texto da tela, nos dois idiomas. */
const COPY = {
  pt: {
    steps: ["Abrindo a página inicial", "Lendo robots.txt e sitemap.xml", "Conferindo title, description e H1 a H3", "Validando canonical, OpenGraph e JSON-LD", "Checando acesso dos robôs de IA"],
    sev: { critical: "Crítico", warning: "Atenção", notice: "Melhoria" } as Record<Severity, string>,
    status: { fail: "Erro", warn: "Atenção", pass: "OK" } as Record<ChecklistStatus, string>,
    promptLabel: {
      "code-editor": "Cursor / Claude Code",
      chat: "ChatGPT / Claude (painel do site)",
      server: "Servidor e hospedagem",
      content: "Textos",
    } as Record<FixPrompt["target"], string>,
    verdict: (n: number): string => (n >= 90 ? "Excelente" : n >= 75 ? "Bom, com ajustes" : n >= 50 ? "Precisa de atenção" : "Crítico"),
    errors: (n: number) => plural("pt", n, "erro", "erros"),
    alerts: (n: number) => plural("pt", n, "alerta", "alertas"),
    ok: "ok",
    toolTabs: "Para qual ferramenta",
    copied: "Prompt copiado",
    copyFor: (t: string) => `Copiar prompt para ${t}`,
    affectsGoogle: "Afeta o Google",
    affectsAi: "Afeta a citação em IAs",
    affectedPages: (n: number) => plural("pt", n, "página afetada", "páginas afetadas"),
    example: (u: string) => `, por exemplo ${u}`,
    mayCost: (r: string) => ` · pode custar ${r} por mês (estimativa)`,
    range: (a: number, b: number) => `${money0("pt", a)} a ${money0("pt", b)}`,
    freeFix: "Correção liberada grátis",
    lockedPrompt: "Prompt de correção pronto para Cursor e Claude",
    lockedMore: (n: number) => ` (+${n} para outras ferramentas)`,
    lockedTail: ", com o código atual e o que mudar em cada página. Está no Pro.",
    unlock: "Desbloquear prompts",
    howToFix: "Como corrigir:",
    emailLabel: "Seu e-mail",
    emailPlaceholder: "voce@empresa.com.br",
    emailInvalid: "Digite um e-mail válido.",
    sending: "Enviando…",
    failedRetry: "Não deu certo agora. Tente de novo.",
    failed: "Não deu certo agora.",
    fullReport: "Ver relatório completo",
    freeNoCard: "Grátis e sem cartão. Usamos o e-mail só para a sua conta.",
    diagnosisOf: (h: string) => `Diagnóstico de ${h}`,
    pagesAnalyzed: (n: number) => plural("pt", n, "página analisada", "páginas analisadas"),
    checks: (n: number) => plural("pt", n, "verificação", "verificações"),
    inSecs: (s: string) => ` · em ${s} s`,
    scoreAria: (n: number) => `Nota ${n} de 100`,
    searchTitle: "Google e Bing",
    searchNote: "SEO técnico da página inicial",
    aiTitle: "IAs: ChatGPT, Perplexity, Gemini",
    aiNote: "Chance de ser citado (GEO)",
    priorities: "Prioridades",
    fixFirst: "O que corrigir primeiro",
    moreProblems: (n: number) => `Mais ${plural("pt", n, "problema", "problemas")} com prompt de correção pronto`,
    keepRight: "Mantenha o site certo depois de corrigir",
    lockedCounts: (c: number, w: number, n: number) =>
      [c && plural("pt", c, "crítico", "críticos"), w && `${w} de atenção`, n && plural("pt", n, "melhoria", "melhorias")].filter(Boolean).join(", "),
    pages: (n: number) => plural("pt", n, "página", "páginas"),
    andMore: (n: number) => `e mais ${n}`,
    inPro: "No Pro você recebe",
    proItems: [
      "Prompt para Cursor e Claude em todos os problemas",
      "Auditoria do site inteiro, com GEO em todas as páginas",
      "Monitoramento semanal: alerta se um deploy quebrar o SEO ou a citação em IAs",
    ],
    proPrice: `${money2("pt", PLANS.pro.annualPriceBRL / 12)}/mês no plano anual · ou R$ ${PLANS.pro.priceBRL}/mês no mensal`,
    notYet: "Ainda não quer assinar?",
    notYetText: "Crie uma conta grátis para guardar este diagnóstico e ver a lista completa com as páginas afetadas.",
    invalidUrl: "Digite um endereço válido, por exemplo seusite.com.br",
    unexpectedTitle: "Não conseguimos concluir a análise",
    unexpected: "O servidor respondeu de um jeito inesperado. Tente de novo em instantes.",
    slowTitle: "A análise demorou demais",
    slow: "O site levou tempo demais para responder às nossas requisições.",
    slowHint: "Abra o site no navegador. Se ele estiver lento para você também, o Google e as IAs percebem o mesmo.",
    offlineTitle: "Sem conexão com o Hedoseo",
    offline: "Não conseguimos falar com o nosso servidor. Confira a sua internet.",
    offlineHint: "Tente de novo em instantes.",
    siteLabel: "Endereço do site",
    sitePlaceholder: "seusite.com.br",
    analyzing: "Analisando…",
    analyze: "Analisar grátis",
    idleMsg: "Sem cadastro. Resultado em poucos segundos. Nada é alterado no seu site.",
    analyzingHost: (h: string) => `Analisando ${h}`,
    whatToDo: "O que fazer:",
    technical: "Detalhe técnico:",
    tryAnother: "Tentar outro endereço",
  },
  en: {
    steps: ["Opening the home page", "Reading robots.txt and sitemap.xml", "Checking title, description and H1 to H3", "Validating canonical, OpenGraph and JSON-LD", "Checking access for AI crawlers"],
    sev: { critical: "Critical", warning: "Warning", notice: "Improvement" } as Record<Severity, string>,
    status: { fail: "Error", warn: "Warning", pass: "OK" } as Record<ChecklistStatus, string>,
    promptLabel: {
      "code-editor": "Cursor / Claude Code",
      chat: "ChatGPT / Claude (site dashboard)",
      server: "Server and hosting",
      content: "Copy",
    } as Record<FixPrompt["target"], string>,
    verdict: (n: number): string => (n >= 90 ? "Excellent" : n >= 75 ? "Good, with tweaks" : n >= 50 ? "Needs attention" : "Critical"),
    errors: (n: number) => plural("en", n, "error", "errors"),
    alerts: (n: number) => plural("en", n, "warning", "warnings"),
    ok: "ok",
    toolTabs: "Which tool",
    copied: "Prompt copied",
    copyFor: (t: string) => `Copy prompt for ${t}`,
    affectsGoogle: "Affects Google",
    affectsAi: "Affects AI citations",
    affectedPages: (n: number) => plural("en", n, "affected page", "affected pages"),
    example: (u: string) => `, for example ${u}`,
    mayCost: (r: string) => ` · may cost ${r} per month (estimate)`,
    range: (a: number, b: number) => `${money0("en", a)} to ${money0("en", b)}`,
    freeFix: "Fix unlocked for free",
    lockedPrompt: "Ready-made fix prompt for Cursor and Claude",
    lockedMore: (n: number) => ` (+${n} for other tools)`,
    lockedTail: ", with the current code and what to change on each page. Included in Pro.",
    unlock: "Unlock prompts",
    howToFix: "How to fix:",
    emailLabel: "Your email",
    emailPlaceholder: "you@company.com",
    emailInvalid: "Enter a valid email.",
    sending: "Sending…",
    failedRetry: "That didn't work. Please try again.",
    failed: "That didn't work.",
    fullReport: "See the full report",
    freeNoCard: "Free, no card needed. We only use your email for your account.",
    diagnosisOf: (h: string) => `Diagnosis of ${h}`,
    pagesAnalyzed: (n: number) => plural("en", n, "page analyzed", "pages analyzed"),
    checks: (n: number) => plural("en", n, "check", "checks"),
    inSecs: (s: string) => ` · in ${s} s`,
    scoreAria: (n: number) => `Score ${n} out of 100`,
    searchTitle: "Google and Bing",
    searchNote: "Technical SEO of the home page",
    aiTitle: "AI: ChatGPT, Perplexity, Gemini",
    aiNote: "Chance of being cited (GEO)",
    priorities: "Priorities",
    fixFirst: "What to fix first",
    moreProblems: (n: number) => `${plural("en", n, "more issue", "more issues")} with a ready-made fix prompt`,
    keepRight: "Keep your site healthy after fixing it",
    lockedCounts: (c: number, w: number, n: number) =>
      [c && `${c} critical`, w && plural("en", w, "warning", "warnings"), n && plural("en", n, "improvement", "improvements")].filter(Boolean).join(", "),
    pages: (n: number) => plural("en", n, "page", "pages"),
    andMore: (n: number) => `and ${n} more`,
    inPro: "With Pro you get",
    proItems: [
      "A Cursor and Claude prompt for every issue",
      "A full-site audit, with GEO checks on every page",
      "Weekly monitoring: an alert if a deploy breaks your SEO or AI citations",
    ],
    proPrice: `${money2("en", PLANS.pro.annualPriceBRL / 12)}/mo on the annual plan · or ${money0("en", PLANS.pro.priceBRL)}/mo monthly`,
    notYet: "Not ready to subscribe?",
    notYetText: "Create a free account to save this diagnosis and see the full list with every affected page.",
    invalidUrl: "Enter a valid address, for example yoursite.com",
    unexpectedTitle: "We couldn't finish the analysis",
    unexpected: "The server sent an unexpected response. Please try again in a moment.",
    slowTitle: "The analysis took too long",
    slow: "The site took too long to respond to our requests.",
    slowHint: "Open the site in your browser. If it is slow for you too, Google and AI crawlers notice it as well.",
    offlineTitle: "Can't reach Hedoseo",
    offline: "We couldn't reach our server. Check your internet connection.",
    offlineHint: "Try again in a moment.",
    siteLabel: "Website address",
    sitePlaceholder: "yoursite.com",
    analyzing: "Analyzing…",
    analyze: "Run free audit",
    idleMsg: "No signup. Results in a few seconds. Nothing on your site is changed.",
    analyzingHost: (h: string) => `Analyzing ${h}`,
    whatToDo: "What to do:",
    technical: "Technical detail:",
    tryAnother: "Try another address",
  },
};
type Copy = (typeof COPY)["pt"];

/** Id aleatório do navegador, só para contar o funil. Sem cookie e sem dado pessoal. */
function visitorId(): string | undefined {
  try {
    let id = localStorage.getItem("hd_vid");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("hd_vid", id);
    }
    return id;
  } catch {
    return undefined;
  }
}

function sendEvent(name: "result_view" | "prompt_copy" | "unlock_click", host: string, props?: Record<string, string | number>) {
  try {
    void fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, vid: visitorId(), host, props }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* métrica nunca atrapalha o visitante */
  }
}

const tone = (n: number) => (n >= 75 ? "good" : n >= 50 ? "mid" : "bad");

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/** Normaliza o que o usuário digitou; null = inválido. */
function toUrl(raw: string): string | null {
  let v = raw.trim();
  if (!v) return null;
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    const u = new URL(v);
    return u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}

function Icon({ status }: { status: ChecklistStatus }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="hs-ico">
      {status === "pass" && <path d="m5 10.5 3.2 3.2L15 7" />}
      {status === "warn" && <path d="M10 5.5v5.5M10 14.2v.3" />}
      {status === "fail" && <path d="m6.5 6.5 7 7m0-7-7 7" />}
    </svg>
  );
}

function Checklist({ title, note, items, t }: { title: string; note: string; items: ChecklistItem[]; t: Copy }) {
  const sorted = [...items].sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  const fails = items.filter((i) => i.status === "fail").length;
  const warns = items.filter((i) => i.status === "warn").length;
  return (
    <section className="hs-group" aria-label={title}>
      <header>
        <h3>{title}</h3>
        <p>
          {note} · {fails ? `${t.errors(fails)}, ` : ""}
          {warns ? `${t.alerts(warns)}, ` : ""}
          {items.length - fails - warns} {t.ok}
        </p>
      </header>
      <ul>
        {sorted.map((c) => (
          <li key={c.id} className={`hs-row ${c.status}`}>
            <Icon status={c.status} />
            <div>
              <p className="hs-label">
                {c.label} <span className="sr">({t.status[c.status]})</span>
              </p>
              <p className="hs-found">{c.found}</p>
              {c.status !== "pass" && <p className="hs-impact">{c.impact}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PromptBox({ prompts, host, issueId, t }: { prompts: FixPrompt[]; host: string; issueId: string; t: Copy }) {
  const [tab, setTab] = useState(0);
  const [copied, setCopied] = useState(false);
  const current = prompts[tab];
  async function copy() {
    try {
      await navigator.clipboard.writeText(current.prompt);
    } catch {
      // navegador sem permissão de área de transferência: seleciona o texto para o usuário copiar
      const pre = document.getElementById(`prompt-${issueId}`);
      if (pre) window.getSelection()?.selectAllChildren(pre);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
    sendEvent("prompt_copy", host, { issue: issueId, target: current.target });
  }
  return (
    <div className="hs-prompt">
      {prompts.length > 1 && (
        <div className="hs-tabs" role="tablist" aria-label={t.toolTabs}>
          {prompts.map((p, i) => (
            <button key={p.target} type="button" role="tab" aria-selected={i === tab} onClick={() => setTab(i)}>
              {t.promptLabel[p.target]}
            </button>
          ))}
        </div>
      )}
      <pre id={`prompt-${issueId}`} tabIndex={0}>{current.prompt}</pre>
      <button type="button" className="btn btn-solid" onClick={copy}>
        {copied ? t.copied : t.copyFor(t.promptLabel[current.target])}
      </button>
    </div>
  );
}

function IssueCard({ i, host, t, unlockUrl }: { i: PreviewIssue; host: string; t: Copy; unlockUrl: string }) {
  return (
    <li className={i.fix ? "open" : ""}>
      <div className="hs-tags">
        <span className={`hs-sev ${i.severity}`}>{t.sev[i.severity]}</span>
        {i.affects.map((a) => (
          <span key={a} className="hs-chip">
            {a === "google" ? t.affectsGoogle : t.affectsAi}
          </span>
        ))}
      </div>
      <h4>{i.title}</h4>
      <p>{i.description}</p>
      <p className="hs-where">
        {t.affectedPages(i.affectedCount)}
        {i.exampleUrl ? t.example(i.exampleUrl) : ""}
        {i.loss && i.loss.maxBRL > 0 ? t.mayCost(t.range(i.loss.minBRL, i.loss.maxBRL)) : ""}
      </p>
      {i.fix ? (
        <div className="hs-fix">
          <p className="hs-free">{t.freeFix}</p>
          <p>{i.fix.howTo}</p>
          {i.fix.prompts.length > 0 && <PromptBox prompts={i.fix.prompts} host={host} issueId={i.id} t={t} />}
        </div>
      ) : i.locked ? (
        <div className="hs-lockbox">
          <p>
            <b>{t.lockedPrompt}</b>
            {i.promptCount && i.promptCount > 1 ? t.lockedMore(i.promptCount - 1) : ""}
            {t.lockedTail}
          </p>
          <a className="btn btn-ghost" href={unlockUrl} onClick={() => sendEvent("unlock_click", host, { from: "issue", issue: i.id })}>
            {t.unlock}
          </a>
        </div>
      ) : (
        <p className="hs-how">
          <b>{t.howToFix}</b> {i.recommendation}
        </p>
      )}
    </li>
  );
}

function LeadForm({ url, t, lang }: { url: string; t: Copy; lang: Lang }) {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return setMsg({ text: t.emailInvalid, err: true });
    setBusy(true);
    setMsg({ text: t.sending });
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: v, url }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(d.error || t.failedRetry);
      location.href = `${href(lang, "login")}?email=${encodeURIComponent(v)}&next=${encodeURIComponent(href(lang, "dashboard"))}`;
    } catch (err) {
      setBusy(false);
      setMsg({ text: err instanceof Error ? err.message : t.failed, err: true });
    }
  }

  return (
    <form className="hs-lead" onSubmit={submit} noValidate>
      <label htmlFor="lead-email">{t.emailLabel}</label>
      <div className="hs-field">
        <input
          id="lead-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder={t.emailPlaceholder}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button className="btn btn-solid" type="submit" disabled={busy}>
          {t.fullReport}
        </button>
      </div>
      <p className={`hs-msg${msg?.err ? " err" : ""}`} role="status" aria-live="polite">
        {msg?.text}
      </p>
      <small>{t.freeNoCard}</small>
    </form>
  );
}

function Result({ data, t, lang }: { data: FreeAuditPreview; t: Copy; lang: Lang }) {
  const unlockUrl = href(lang, "plans");
  const host = hostOf(data.url);
  const endRef = useRef<HTMLElement>(null);
  // "viu o resultado completo" = rolou até o paywall
  useEffect(() => {
    const el = endRef.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          sendEvent("result_view", host, { score: data.score });
          io.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [host, data.score]);
  const list = data.checklist ?? [];
  const L = data.locked;
  const secs = data.durationMs ? (data.durationMs / 1000).toLocaleString(nf(lang), { maximumFractionDigits: 1 }) : null;
  return (
    <div className="hs-result">
      <header className="hs-summary">
        <div>
          <p className="eyebrow">{t.diagnosisOf(host)}</p>
          <h2>{t.verdict(data.score)}</h2>
          <p className="hs-meta">
            {t.pagesAnalyzed(data.pagesCrawled)}
            {data.checksRun ? ` · ${t.checks(data.checksRun)}` : ""}
            {secs ? t.inSecs(secs) : ""}
          </p>
        </div>
        <div className={`hs-score ${tone(data.score)}`} aria-label={t.scoreAria(data.score)}>
          <b>{data.score}</b>
          <span>/100</span>
        </div>
      </header>

      {list.length > 0 && (
        <div className="hs-groups">
          <Checklist title={t.searchTitle} note={t.searchNote} items={list.filter((c) => c.group === "search")} t={t} />
          <Checklist title={t.aiTitle} note={t.aiNote} items={list.filter((c) => c.group === "ai")} t={t} />
        </div>
      )}

      {data.topIssues.length > 0 && (
        <section className="hs-issues" aria-label={t.priorities}>
          <h3>{t.fixFirst}</h3>
          <ol>
            {data.topIssues.map((i) => (
              <IssueCard key={i.id} i={i} host={host} t={t} unlockUrl={unlockUrl} />
            ))}
          </ol>
        </section>
      )}

      <aside className="hs-paywall" ref={endRef}>
        <div>
          <h3>
            {L.issues ? t.moreProblems(L.issues) : t.keepRight}
          </h3>
          {L.issues > 0 && (
            <p>
              {t.lockedCounts(L.critical, L.warning, L.notice)}.
            </p>
          )}
          {data.lockedIssues && data.lockedIssues.length > 0 && (
            <ul className="hs-locked">
              {data.lockedIssues.map((l) => (
                <li key={l.id}>
                  <span className={`hs-dot ${l.severity}`} aria-hidden="true" />
                  {l.title}
                  <small>{t.pages(l.affectedCount)}</small>
                </li>
              ))}
              {L.issues > data.lockedIssues.length && <li className="more">{t.andMore(L.issues - data.lockedIssues.length)}</li>}
            </ul>
          )}
        </div>
        <div className="hs-pro">
          <p className="hs-pro-title">{t.inPro}</p>
          <ul>
            {t.proItems.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <a className="btn btn-solid" href={unlockUrl} onClick={() => sendEvent("unlock_click", host, { from: "paywall" })}>
            {t.unlock}
          </a>
          <p className="hs-price">{t.proPrice}</p>
        </div>
      </aside>

      <aside className="hs-next">
        <div>
          <h3>{t.notYet}</h3>
          <p>{t.notYetText}</p>
          {data.planAdvice && <p className="hs-advice">{data.planAdvice.headline}</p>}
        </div>
        <LeadForm url={data.url} t={t} lang={lang} />
      </aside>
    </div>
  );
}

export function HomeScanner({ lang = "pt" }: { lang?: Lang }) {
  const t = COPY[lang];
  const STEPS = t.steps;
  const [value, setValue] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [state, setState] = useState<State>({ phase: "idle" });
  const [step, setStep] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.phase !== "scanning") return;
    setStep(0);
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1400);
    return () => clearInterval(timer);
  }, [state.phase, STEPS.length]);

  useEffect(() => {
    if (state.phase === "done" || state.phase === "error") resultRef.current?.focus({ preventScroll: false });
  }, [state.phase]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (state.phase === "scanning") return;
    const url = toUrl(value);
    if (!url) {
      setInputError(t.invalidUrl);
      return;
    }
    setInputError(null);
    setState({ phase: "scanning", host: hostOf(url) });
    const ctrl = new AbortController();
    const kill = setTimeout(() => ctrl.abort(), 40_000);
    try {
      const res = await fetch("/api/audit/free", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, vid: visitorId(), lang }),
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setState({
          phase: "error",
          err: {
            title: data?.title ?? t.unexpectedTitle,
            error: data?.error ?? t.unexpected,
            hint: data?.hint,
            technical: data?.technical,
          },
        });
        return;
      }
      setState({ phase: "done", data: data as FreeAuditPreview });
    } catch (err) {
      const aborted = err instanceof DOMException && err.name === "AbortError";
      setState({
        phase: "error",
        err: aborted
          ? {
              title: t.slowTitle,
              error: t.slow,
              hint: t.slowHint,
            }
          : {
              title: t.offlineTitle,
              error: t.offline,
              hint: t.offlineHint,
            },
      });
    } finally {
      clearTimeout(kill);
    }
  }

  const scanning = state.phase === "scanning";
  return (
    <>
      <form className="hs-form" onSubmit={onSubmit} noValidate aria-busy={scanning}>
        <label htmlFor="site">{t.siteLabel}</label>
        <div className="hs-field">
          <input
            id="site"
            name="site"
            type="url"
            inputMode="url"
            placeholder={t.sitePlaceholder}
            autoComplete="url"
            autoCapitalize="off"
            spellCheck={false}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={!!inputError}
            aria-describedby="site-msg"
          />
          <button className="btn btn-solid" type="submit" disabled={scanning}>
            {scanning ? t.analyzing : t.analyze}
          </button>
        </div>
        <p id="site-msg" className={`hs-msg${inputError ? " err" : ""}`} role="status" aria-live="polite">
          {inputError ?? (scanning ? `${STEPS[step]}…` : t.idleMsg)}
        </p>
      </form>

      <div ref={resultRef} tabIndex={-1} className="hs-out" aria-live="polite">
        {scanning && (
          <div className="hs-loading" role="status">
            <p className="eyebrow">{t.analyzingHost(state.host)}</p>
            <ol>
              {STEPS.map((s, i) => (
                <li key={s} className={i < step ? "done" : i === step ? "now" : ""}>
                  {s}
                </li>
              ))}
            </ol>
          </div>
        )}
        {state.phase === "error" && (
          <div className="hs-error" role="alert">
            <h2>{state.err.title}</h2>
            <p>{state.err.error}</p>
            {state.err.hint && (
              <p className="hs-hint">
                <b>{t.whatToDo}</b> {state.err.hint}
              </p>
            )}
            {state.err.technical && (
              <p className="hs-tech">
                {t.technical} <code>{state.err.technical}</code>
              </p>
            )}
            <button type="button" className="btn btn-ghost" onClick={() => document.getElementById("site")?.focus()}>
              {t.tryAnother}
            </button>
          </div>
        )}
        {state.phase === "done" && <Result data={state.data} t={t} lang={lang} />}
      </div>
    </>
  );
}
