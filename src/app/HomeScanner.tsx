"use client";

import { useEffect, useRef, useState } from "react";
import type { ChecklistItem, ChecklistStatus, FreeAuditPreview, Severity } from "@/lib/report-types";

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
              <li key={i.id}>
                <span className={`hs-sev ${i.severity}`}>{SEV[i.severity]}</span>
                <h4>{i.title}</h4>
                <p>{i.description}</p>
                <p className="hs-how">
                  <b>Como corrigir:</b> {i.recommendation}
                </p>
                <p className="hs-where">
                  {plural(i.affectedCount, "página afetada", "páginas afetadas")}
                  {i.exampleUrl ? `, por exemplo ${i.exampleUrl}` : ""}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <aside className="hs-next">
        <div>
          <h3>
            {L.issues
              ? `Mais ${plural(L.issues, "problema encontrado", "problemas encontrados")}`
              : "Acompanhe o seu site depois de corrigir"}
          </h3>
          <p>
            {L.issues
              ? `${[L.critical && plural(L.critical, "crítico", "críticos"), L.warning && `${L.warning} de atenção`, L.notice && plural(L.notice, "melhoria", "melhorias")].filter(Boolean).join(", ")}. Crie sua conta grátis para ver todos, com as páginas afetadas e a correção pronta do mais importante.`
              : "Crie sua conta grátis para guardar este diagnóstico e comparar com as próximas análises."}
          </p>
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
        body: JSON.stringify({ url }),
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
