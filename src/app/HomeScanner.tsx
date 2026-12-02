"use client";

import { useEffect, useRef, useState } from "react";
import { PLANS } from "@/lib/billing/plans";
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

const STEPS = ["Abrindo a página inicial", "Lendo robots.txt e sitemap.xml", "Conferindo title, description e H1 a H3", "Validando canonical, OpenGraph e JSON-LD", "Checando acesso dos robôs de IA"];
const SEV: Record<Severity, string> = { critical: "Crítico", warning: "Atenção", notice: "Melhoria" };
const ORDER: Record<ChecklistStatus, number> = { fail: 0, warn: 1, pass: 2 };
const STATUS_LABEL: Record<ChecklistStatus, string> = { fail: "Erro", warn: "Atenção", pass: "OK" };

const UNLOCK_URL = "/precos?ciclo=anual#planos";
const PRO_ANNUAL_MONTH = (PLANS.pro.annualPriceBRL / 12).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const PROMPT_LABEL: Record<FixPrompt["target"], string> = {
  "code-editor": "Cursor / Claude Code",
  chat: "ChatGPT / Claude (painel do site)",
  server: "Servidor e hospedagem",
  content: "Textos",
};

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

const brlRange = (min: number, max: number) =>
  `R$ ${Math.round(min).toLocaleString("pt-BR")} a R$ ${Math.round(max).toLocaleString("pt-BR")}`;

const verdict = (n: number) => (n >= 90 ? "Excelente" : n >= 75 ? "Bom, com ajustes" : n >= 50 ? "Precisa de atenção" : "Crítico");
const tone = (n: number) => (n >= 75 ? "good" : n >= 50 ? "mid" : "bad");
const plural = (n: number, one: string, many: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;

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

function Checklist({ title, note, items }: { title: string; note: string; items: ChecklistItem[] }) {
  const sorted = [...items].sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  const fails = items.filter((i) => i.status === "fail").length;
  const warns = items.filter((i) => i.status === "warn").length;
  return (
    <section className="hs-group" aria-label={title}>
      <header>
        <h3>{title}</h3>
        <p>
          {note} · {fails ? `${plural(fails, "erro", "erros")}, ` : ""}
          {warns ? `${plural(warns, "alerta", "alertas")}, ` : ""}
          {items.length - fails - warns} ok
        </p>
      </header>
      <ul>
        {sorted.map((c) => (
          <li key={c.id} className={`hs-row ${c.status}`}>
            <Icon status={c.status} />
            <div>
              <p className="hs-label">
                {c.label} <span className="sr">({STATUS_LABEL[c.status]})</span>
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

function PromptBox({ prompts, host, issueId }: { prompts: FixPrompt[]; host: string; issueId: string }) {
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
        <div className="hs-tabs" role="tablist" aria-label="Para qual ferramenta">
          {prompts.map((p, i) => (
            <button key={p.target} type="button" role="tab" aria-selected={i === tab} onClick={() => setTab(i)}>
              {PROMPT_LABEL[p.target]}
            </button>
          ))}
        </div>
      )}
      <pre id={`prompt-${issueId}`} tabIndex={0}>{current.prompt}</pre>
      <button type="button" className="btn btn-solid" onClick={copy}>
        {copied ? "Prompt copiado" : `Copiar prompt para ${PROMPT_LABEL[current.target]}`}
      </button>
    </div>
  );
}

function IssueCard({ i, host }: { i: PreviewIssue; host: string }) {
  return (
    <li className={i.fix ? "open" : ""}>
      <div className="hs-tags">
        <span className={`hs-sev ${i.severity}`}>{SEV[i.severity]}</span>
        {i.affects.map((a) => (
          <span key={a} className="hs-chip">
            {a === "google" ? "Afeta o Google" : "Afeta a citação em IAs"}
          </span>
        ))}
      </div>
      <h4>{i.title}</h4>
      <p>{i.description}</p>
      <p className="hs-where">
        {plural(i.affectedCount, "página afetada", "páginas afetadas")}
        {i.exampleUrl ? `, por exemplo ${i.exampleUrl}` : ""}
        {i.loss && i.loss.maxBRL > 0 ? ` · pode custar ${brlRange(i.loss.minBRL, i.loss.maxBRL)} por mês (estimativa)` : ""}
      </p>
      {i.fix ? (
        <div className="hs-fix">
          <p className="hs-free">Correção liberada grátis</p>
          <p>{i.fix.howTo}</p>
          {i.fix.prompts.length > 0 && <PromptBox prompts={i.fix.prompts} host={host} issueId={i.id} />}
        </div>
      ) : i.locked ? (
        <div className="hs-lockbox">
          <p>
            <b>Prompt de correção pronto para Cursor e Claude</b>
            {i.promptCount && i.promptCount > 1 ? ` (+${i.promptCount - 1} para outras ferramentas)` : ""}, com o
            código atual e o que mudar em cada página. Está no Pro.
          </p>
          <a className="btn btn-ghost" href={UNLOCK_URL} onClick={() => sendEvent("unlock_click", host, { from: "issue", issue: i.id })}>
            Desbloquear prompts
          </a>
        </div>
      ) : (
        <p className="hs-how">
          <b>Como corrigir:</b> {i.recommendation}
        </p>
      )}
    </li>
  );
}

function LeadForm({ url }: { url: string }) {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return setMsg({ text: "Digite um e-mail válido.", err: true });
    setBusy(true);
    setMsg({ text: "Enviando…" });
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: v, url }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(d.error || "Não deu certo agora. Tente de novo.");
      location.href = `/entrar?email=${encodeURIComponent(v)}&next=${encodeURIComponent("/painel")}`;
    } catch (err) {
      setBusy(false);
      setMsg({ text: err instanceof Error ? err.message : "Não deu certo agora.", err: true });
    }
  }

  return (
    <form className="hs-lead" onSubmit={submit} noValidate>
      <label htmlFor="lead-email">Seu e-mail</label>
      <div className="hs-field">
        <input
          id="lead-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="voce@empresa.com.br"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button className="btn btn-solid" type="submit" disabled={busy}>
          Ver relatório completo
        </button>
      </div>
      <p className={`hs-msg${msg?.err ? " err" : ""}`} role="status" aria-live="polite">
        {msg?.text}
      </p>
      <small>Grátis e sem cartão. Usamos o e-mail só para a sua conta.</small>
    </form>
  );
}

function Result({ data }: { data: FreeAuditPreview }) {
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
  const secs = data.durationMs ? (data.durationMs / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : null;
  return (
    <div className="hs-result">
      <header className="hs-summary">
        <div>
          <p className="eyebrow">Diagnóstico de {host}</p>
          <h2>{verdict(data.score)}</h2>
          <p className="hs-meta">
            {plural(data.pagesCrawled, "página analisada", "páginas analisadas")}
            {data.checksRun ? ` · ${plural(data.checksRun, "verificação", "verificações")}` : ""}
            {secs ? ` · em ${secs} s` : ""}
          </p>
        </div>
        <div className={`hs-score ${tone(data.score)}`} aria-label={`Nota ${data.score} de 100`}>
          <b>{data.score}</b>
          <span>/100</span>
        </div>
      </header>

      {list.length > 0 && (
        <div className="hs-groups">
          <Checklist title="Google e Bing" note="SEO técnico da página inicial" items={list.filter((c) => c.group === "search")} />
          <Checklist title="IAs: ChatGPT, Perplexity, Gemini" note="Chance de ser citado (GEO)" items={list.filter((c) => c.group === "ai")} />
        </div>
      )}

      {data.topIssues.length > 0 && (
        <section className="hs-issues" aria-label="Prioridades">
          <h3>O que corrigir primeiro</h3>
          <ol>
            {data.topIssues.map((i) => (
              <IssueCard key={i.id} i={i} host={host} />
            ))}
          </ol>
        </section>
      )}

      <aside className="hs-paywall" ref={endRef}>
        <div>
          <h3>
            {L.issues
              ? `Mais ${plural(L.issues, "problema", "problemas")} com prompt de correção pronto`
              : "Mantenha o site certo depois de corrigir"}
          </h3>
          {L.issues > 0 && (
            <p>
              {[L.critical && plural(L.critical, "crítico", "críticos"), L.warning && `${L.warning} de atenção`, L.notice && plural(L.notice, "melhoria", "melhorias")]
                .filter(Boolean)
                .join(", ")}
              .
            </p>
          )}
          {data.lockedIssues && data.lockedIssues.length > 0 && (
            <ul className="hs-locked">
              {data.lockedIssues.map((l) => (
                <li key={l.id}>
                  <span className={`hs-dot ${l.severity}`} aria-hidden="true" />
                  {l.title}
                  <small>{plural(l.affectedCount, "página", "páginas")}</small>
                </li>
              ))}
              {L.issues > data.lockedIssues.length && <li className="more">e mais {L.issues - data.lockedIssues.length}</li>}
            </ul>
          )}
        </div>
        <div className="hs-pro">
          <p className="hs-pro-title">No Pro você recebe</p>
          <ul>
            <li>Prompt para Cursor e Claude em todos os problemas</li>
            <li>Auditoria do site inteiro, com GEO em todas as páginas</li>
            <li>Monitoramento semanal: alerta se um deploy quebrar o SEO ou a citação em IAs</li>
          </ul>
          <a className="btn btn-solid" href={UNLOCK_URL} onClick={() => sendEvent("unlock_click", host, { from: "paywall" })}>
            Desbloquear prompts
          </a>
          <p className="hs-price">R$ {PRO_ANNUAL_MONTH}/mês no plano anual · ou R$ {PLANS.pro.priceBRL}/mês no mensal</p>
        </div>
      </aside>

      <aside className="hs-next">
        <div>
          <h3>Ainda não quer assinar?</h3>
          <p>Crie uma conta grátis para guardar este diagnóstico e ver a lista completa com as páginas afetadas.</p>
          {data.planAdvice && <p className="hs-advice">{data.planAdvice.headline}</p>}
        </div>
        <LeadForm url={data.url} />
      </aside>
    </div>
  );
}

export function HomeScanner() {
  const [value, setValue] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [state, setState] = useState<State>({ phase: "idle" });
  const [step, setStep] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.phase !== "scanning") return;
    setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1400);
    return () => clearInterval(t);
  }, [state.phase]);

  useEffect(() => {
    if (state.phase === "done" || state.phase === "error") resultRef.current?.focus({ preventScroll: false });
  }, [state.phase]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (state.phase === "scanning") return;
    const url = toUrl(value);
    if (!url) {
      setInputError("Digite um endereço válido, por exemplo seusite.com.br");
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
        body: JSON.stringify({ url, vid: visitorId() }),
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setState({
          phase: "error",
          err: {
            title: data?.title ?? "Não conseguimos concluir a análise",
            error: data?.error ?? "O servidor respondeu de um jeito inesperado. Tente de novo em instantes.",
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
              title: "A análise demorou demais",
              error: "O site levou tempo demais para responder às nossas requisições.",
              hint: "Abra o site no navegador. Se ele estiver lento para você também, o Google e as IAs percebem o mesmo.",
            }
          : {
              title: "Sem conexão com o Hedoseo",
              error: "Não conseguimos falar com o nosso servidor. Confira a sua internet.",
              hint: "Tente de novo em instantes.",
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
        <label htmlFor="site">Endereço do site</label>
        <div className="hs-field">
          <input
            id="site"
            name="site"
            type="url"
            inputMode="url"
            placeholder="seusite.com.br"
            autoComplete="url"
            autoCapitalize="off"
            spellCheck={false}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={!!inputError}
            aria-describedby="site-msg"
          />
          <button className="btn btn-solid" type="submit" disabled={scanning}>
            {scanning ? "Analisando…" : "Analisar grátis"}
          </button>
        </div>
        <p id="site-msg" className={`hs-msg${inputError ? " err" : ""}`} role="status" aria-live="polite">
          {inputError ?? (scanning ? `${STEPS[step]}…` : "Sem cadastro. Resultado em poucos segundos. Nada é alterado no seu site.")}
        </p>
      </form>

      <div ref={resultRef} tabIndex={-1} className="hs-out" aria-live="polite">
        {scanning && (
          <div className="hs-loading" role="status">
            <p className="eyebrow">Analisando {state.host}</p>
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
                <b>O que fazer:</b> {state.err.hint}
              </p>
            )}
            {state.err.technical && (
              <p className="hs-tech">
                Detalhe técnico: <code>{state.err.technical}</code>
              </p>
            )}
            <button type="button" className="btn btn-ghost" onClick={() => document.getElementById("site")?.focus()}>
              Tentar outro endereço
            </button>
          </div>
        )}
        {state.phase === "done" && <Result data={state.data} />}
      </div>
    </>
  );
}
