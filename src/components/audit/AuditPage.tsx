"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatBudget } from "@/lib/billing/format";
import { PLANS } from "@/lib/billing/plans";
import { Arrow, Check, Constellation } from "@/components/hedo/chrome";
import { Report } from "@/components/report/Report";
import { formatDate, href, localeOf } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import {
  AuditError,
  SAVED_AUDIT_KEY,
  displayHost,
  hasSessionCookie,
  normalizeUrl,
  parseSavedAudit,
  prefilledSiteFromHash,
  runAudit,
  toggleWww,
  urlFromSearch,
  type AuditFailure,
  type SavedAudit,
} from "@/lib/run-audit";
import type { AuditReport } from "@/lib/report-types";

type State =
  | { phase: "idle"; error?: string }
  | { phase: "scanning"; url: string }
  | { phase: "failed"; url: string; failure: AuditFailure }
  | { phase: "report"; report: AuditReport; isMock: boolean; restoredAt?: string };

/** Último site analisado com sucesso neste navegador (só para dizer "você já usou com ..."). */
const LAST_HOST_KEY = "hedoseo:ultimo-site";

const PLAN_NAME: Record<Lang, Record<string, string>> = {
  pt: { free: "Grátis", starter: "Starter", pro: "Pro", agency: "Agência" },
  en: { free: "Free", starter: "Starter", pro: "Pro", agency: "Agency" },
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

const COPY = {
  pt: {
    checks: [
      "Rastreamento e indexação no Google",
      "Títulos, descrições e cabeçalhos",
      "Links quebrados e redirecionamentos",
      "Velocidade e celular",
      "HTTPS e segurança",
      "Dados estruturados e acesso das IAs",
    ],
    working: "Rastreando e verificando…",
    elapsed: "Tempo decorrido",
    stepsTitle: "O que está acontecendo",
    steps: [
      "Abrimos a página inicial e lemos o robots.txt e o sitemap.",
      "Seguimos os links e baixamos as páginas, como um robô de busca.",
      "Rodamos as verificações em cada página e montamos o relatório.",
    ],
    note0: "No plano Grátis, a análise costuma terminar em menos de 1 minuto. Não feche a página.",
    note30: "Ainda rastreando. Quanto mais páginas o site tem, mais demora.",
    note60: `Sites grandes levam até ${formatBudget(PLANS.pro.limits.crawl.budgetMs)} no Pro, que rastreia mais páginas. Pode deixar esta aba aberta.`,
    invalid: "Digite um endereço válido, por exemplo: seusite.com.br",
    again: "Nova análise",
    restored: (d: string) => `Último relatório desta aba, de ${d}. Ele fica só neste navegador até você fechar a aba.`,
    eyebrow: "Auditoria de SEO grátis",
    title: (
      <>
        Veja o que impede seu site de <em>aparecer no Google</em>.
      </>
    ),
    sub: "Cole o endereço do site. A Hedoseo lê as páginas públicas como um robô de busca e lista os problemas técnicos, do mais grave ao mais leve, com as páginas afetadas e o que fazer.",
    label: "Endereço do site",
    placeholder: "seusite.com.br",
    compLabel: "Comparar com um concorrente (opcional)",
    compPlaceholder: "concorrente.com.br",
    submit: "Analisar",
    whatChecks: "O que a auditoria verifica",
    youGet: "E você recebe",
    gets: (pricing: string) => (
      <>
        <strong>Auditoria grátis detalhada:</strong> a nota de 0 a 100 e a lista completa de problemas com as páginas afetadas (a prévia rápida da home mostra só os 3 mais urgentes). No Grátis, uma melhoria simples vem com a
        correção pronta, como amostra. Nos <Link href={pricing}>planos pagos</Link>, todas vêm com correção e prompts
        para IA.
      </>
    ),
    retry: "Tentar de novo",
    withWww: (h: string) => `Tentar com ${h}`,
    plans: "Ver planos",
    login: "Entrar",
    edit: "Ou corrija o endereço abaixo.",
    fail: {
      network: {
        title: "A conexão caiu",
        body: "A resposta da análise não chegou. Pode ser a sua internet ou uma instabilidade do nosso lado. Tente de novo.",
      },
      server: {
        title: "Não conseguimos concluir a análise",
        body: "Algo falhou do nosso lado. Tente de novo em instantes. Se continuar, escreva para suporte@hedoseo.com.br.",
      },
      site: {
        title: "Não conseguimos abrir esse site",
        body: "O site não respondeu como esperado. Confira se ele abre no navegador e tente de novo.",
      },
      rate: {
        title: "Muitas análises em pouco tempo",
        wait: (s: string) => `Espere ${s} e tente de novo.`,
        waitUnknown: "Espere um minuto e tente de novo.",
        ready: "Já pode tentar de novo.",
      },
    },
    quota: {
      sitesTitle: (plan: string, n: number) => `O ${plan} analisa ${n} ${n === 1 ? "site" : "sites"} por mês`,
      auditsTitle: (plan: string, n: number) => `Você usou as ${n} análises do mês no plano ${plan}`,
      usedWith: (h: string) => `Você já usou com ${h}. Esse mesmo site pode ser analisado de novo, dentro do limite de análises do mês.`,
      usedCount: (n: number) => `Você já analisou ${n} ${n === 1 ? "site" : "sites"} este mês.`,
      reset: "A cota volta no dia 1º do próximo mês (horário de Brasília). Para analisar agora, veja os planos.",
      loginHint: "Já tem conta? Entre para usar a cota do seu plano.",
      again: (h: string) => `Analisar ${h} de novo`,
    },
  },
  en: {
    checks: [
      "Google crawling and indexing",
      "Titles, descriptions and headings",
      "Broken links and redirects",
      "Speed and mobile",
      "HTTPS and security",
      "Structured data and AI crawler access",
    ],
    working: "Crawling and checking…",
    elapsed: "Time elapsed",
    stepsTitle: "What's happening",
    steps: [
      "We open the home page and read robots.txt and the sitemap.",
      "We follow the links and download the pages, the way a search crawler does.",
      "We run the checks on each page and build the report.",
    ],
    note0: "On the Free plan, the audit usually finishes in under a minute. Don't close the page.",
    note30: "Still crawling. The more pages a site has, the longer it takes.",
    note60: `Large sites take up to ${formatBudget(PLANS.pro.limits.crawl.budgetMs)} on Pro, which crawls more pages. You can leave this tab open.`,
    invalid: "Enter a valid address, for example: yoursite.com",
    again: "New audit",
    restored: (d: string) => `Last report from this tab, from ${d}. It stays only in this browser until you close the tab.`,
    eyebrow: "Free SEO audit",
    title: (
      <>
        See what keeps your site from <em>showing up on Google</em>.
      </>
    ),
    sub: "Paste your site's address. Hedoseo reads the public pages the way a search crawler does and lists the technical issues, most serious first, with the affected pages and what to do.",
    label: "Website address",
    placeholder: "yoursite.com",
    compLabel: "Compare with a competitor (optional)",
    compPlaceholder: "competitor.com",
    submit: "Analyze",
    whatChecks: "What the audit checks",
    youGet: "What you get",
    gets: (pricing: string) => (
      <>
        <strong>Detailed free audit:</strong> a score from 0 to 100 and the full list of issues with the affected pages (the quick preview on the home page shows only the 3 most urgent). On Free, one simple improvement comes
        with the ready-made fix, as a sample. On <Link href={pricing}>paid plans</Link>, every issue comes with a fix
        and AI prompts.
      </>
    ),
    retry: "Try again",
    withWww: (h: string) => `Try ${h}`,
    plans: "See plans",
    login: "Log in",
    edit: "Or fix the address below.",
    fail: {
      network: {
        title: "The connection dropped",
        body: "The audit's response didn't arrive. It may be your internet or a hiccup on our side. Please try again.",
      },
      server: {
        title: "We couldn't finish the audit",
        body: "Something failed on our side. Try again in a moment. If it keeps happening, write to suporte@hedoseo.com.br.",
      },
      site: {
        title: "We couldn't open this site",
        body: "The site didn't respond as expected. Check that it opens in your browser and try again.",
      },
      rate: {
        title: "Too many audits in a short time",
        wait: (s: string) => `Wait ${s} and try again.`,
        waitUnknown: "Wait a minute and try again.",
        ready: "You can try again now.",
      },
    },
    quota: {
      sitesTitle: (plan: string, n: number) => `The ${plan} plan audits ${n} ${n === 1 ? "site" : "sites"} a month`,
      auditsTitle: (plan: string, n: number) => `You've used the ${n} audits of the month on the ${plan} plan`,
      usedWith: (h: string) => `You already used it on ${h}. You can audit that same site again, within the month's audit limit.`,
      usedCount: (n: number) => `You've already audited ${n} ${n === 1 ? "site" : "sites"} this month.`,
      reset: "Your quota resets on the 1st of next month (Brasília time). To audit now, see the plans.",
      loginHint: "Already have an account? Log in to use your plan's quota.",
      again: (h: string) => `Audit ${h} again`,
    },
  },
};

const read = (store: "local" | "session", key: string): string | null => {
  try {
    return (store === "local" ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
};
const write = (store: "local" | "session", key: string, value: string | null) => {
  try {
    const s = store === "local" ? localStorage : sessionStorage;
    if (value === null) s.removeItem(key);
    else s.setItem(key, value);
  } catch {
    // aba anônima ou cota cheia: o relatório só não sobrevive a recarregar
  }
};

/** Espera honesta: cronômetro de verdade e o que está sendo feito, sem porcentagem inventada. */
function Scanning({ url, lang }: { url: string; lang: Lang }) {
  const t = COPY[lang];
  const [seconds, setSeconds] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const start = Date.now();
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  const note = seconds >= 60 ? t.note60 : seconds >= 30 ? t.note30 : t.note0;
  return (
    <div className="scan" ref={ref} tabIndex={-1} aria-labelledby="scan-host scan-working">
      <p className="scan-host" id="scan-host">
        {displayHost(url)}
      </p>
      <p className="scan-status">
        <span id="scan-working">{t.working}</span>{" "}
        <span className="scan-clock" role="timer" aria-label={`${t.elapsed}: ${clock(seconds)}`}>
          {clock(seconds)}
        </span>
      </p>
      <div className="scan-bar" aria-hidden="true">
        <i />
      </div>
      <p className="vlabel">{t.stepsTitle}</p>
      <ol className="scan-steps">
        {t.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <p className="side-note" role="status">
        {note}
      </p>
    </div>
  );
}

function FailureCard({
  failure,
  url,
  lang,
  lastHost,
  loggedIn,
  onRetry,
}: {
  failure: AuditFailure;
  url: string;
  lang: Lang;
  lastHost: string | null;
  loggedIn: boolean;
  onRetry: (url: string) => void;
}) {
  const t = COPY[lang];
  const ref = useRef<HTMLHeadingElement>(null);
  const [wait, setWait] = useState(failure.kind === "rate" ? failure.retryAfterSec : null);
  useEffect(() => ref.current?.focus(), [failure]);
  useEffect(() => {
    if (failure.kind !== "rate" || failure.retryAfterSec === null) return;
    const until = Date.now() + failure.retryAfterSec * 1000;
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setWait(left);
      if (!left) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [failure]);

  const retry = (
    <button type="button" className="btn btn-solid btn-auto" onClick={() => onRetry(url)} disabled={!!wait}>
      {t.retry} <Arrow />
    </button>
  );
  let title: string;
  let body: React.ReactNode;
  let actions: React.ReactNode = retry;

  if (failure.kind === "network") {
    title = t.fail.network.title;
    body = <p>{t.fail.network.body}</p>;
  } else if (failure.kind === "rate") {
    title = t.fail.rate.title;
    body = (
      <p role="status">
        {wait === null ? t.fail.rate.waitUnknown : wait > 0 ? t.fail.rate.wait(clock(wait)) : t.fail.rate.ready}
      </p>
    );
  } else if (failure.kind === "quota") {
    const plan = PLAN_NAME[lang][failure.plan ?? "free"] ?? failure.plan ?? PLAN_NAME[lang].free;
    const pricing = failure.upgradeUrl ?? href(lang, "pricing");
    const login = `${href(lang, "login")}?next=${encodeURIComponent(href(lang, "audit"))}`;
    const sites = failure.code === "quota_sites";
    title = sites
      ? t.quota.sitesTitle(plan, failure.limits.maxSitesPerMonth ?? 1)
      : t.quota.auditsTitle(plan, failure.limits.auditsPerMonth ?? failure.usage.audits ?? 0);
    const used = sites ? (lastHost ? t.quota.usedWith(lastHost) : failure.usage.sites ? t.quota.usedCount(failure.usage.sites) : null) : null;
    body = (
      <>
        {used && <p>{used}</p>}
        <p>{t.quota.reset}</p>
        {!loggedIn && <p>{t.quota.loginHint}</p>}
      </>
    );
    actions = (
      <>
        <Link className="btn btn-solid btn-auto" href={pricing}>
          {t.plans} <Arrow />
        </Link>
        {!loggedIn && (
          <a className="btn btn-ghost btn-auto" href={login}>
            {t.login}
          </a>
        )}
        {sites && lastHost && (
          <button type="button" className="btn btn-ghost btn-auto" onClick={() => onRetry(`https://${lastHost}/`)}>
            {t.quota.again(lastHost)}
          </button>
        )}
      </>
    );
  } else if (failure.kind === "site") {
    title = failure.title ?? t.fail.site.title;
    body = (
      <>
        <p>{failure.message ?? t.fail.site.body}</p>
        {failure.hint && <p>{failure.hint}</p>}
      </>
    );
    const other = failure.code === "private_host" ? null : toggleWww(url);
    actions = (
      <>
        {retry}
        {other && (
          <button type="button" className="btn btn-ghost btn-auto" onClick={() => onRetry(other)}>
            {t.withWww(displayHost(other))}
          </button>
        )}
      </>
    );
  } else {
    // "server" e "invalid" (o 400 normalmente vira erro no formulário, mas por garantia)
    title = ("title" in failure && failure.title) || t.fail.server.title;
    body = (
      <>
        <p>{failure.message ?? t.fail.server.body}</p>
        {"hint" in failure && failure.hint && <p>{failure.hint}</p>}
      </>
    );
  }

  return (
    <div className={`fail-card fail-${failure.kind}`}>
      <p className="vlabel">{displayHost(url)}</p>
      <h2 ref={ref} tabIndex={-1}>
        {title}
      </h2>
      <div className="fail-body">{body}</div>
      <div className="fail-actions">{actions}</div>
    </div>
  );
}

/**
 * Página da auditoria completa (/auditoria e /en/audit).
 * `children` é o conteúdo fixo abaixo do formulário (o que verifica, limites, privacidade, perguntas),
 * renderizado no servidor; some enquanto o relatório está na tela.
 */
export function AuditPage({ lang = "pt", children }: { lang?: Lang; children?: React.ReactNode }) {
  const t = COPY[lang];
  const [state, setState] = useState<State>({ phase: "idle" });
  const [value, setValue] = useState("");
  const [competitorValue, setCompetitorValue] = useState("");
  const [lastHost, setLastHost] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);
  const booted = useRef(false);

  const start = useCallback(
    async (url: string, competitorUrl?: string) => {
      if (prefilledSiteFromHash(window.location.hash) || window.location.hash === "#exemplo") {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
      setValue(displayHost(url));
      setState({ phase: "scanning", url });
      write("session", SAVED_AUDIT_KEY, null);
      try {
        const { report, isMock } = await runAudit(url, lang, { competitorUrl });
        setState({ phase: "report", report, isMock });
        if (!isMock) {
          const saved: SavedAudit = { url, savedAt: new Date().toISOString(), lang, report };
          write("session", SAVED_AUDIT_KEY, JSON.stringify(saved));
          const host = new URL(report.url || url).hostname;
          write("local", LAST_HOST_KEY, host);
          setLastHost(host);
        }
      } catch (err) {
        const failure: AuditFailure = err instanceof AuditError ? err.failure : { kind: "network" };
        if (failure.kind === "invalid") setState({ phase: "idle", error: failure.message ?? t.invalid });
        else setState({ phase: "failed", url, failure });
      }
    },
    [lang, t.invalid],
  );

  // Na chegada: ?url= preenche e já analisa; senão, volta o último relatório desta aba.
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    setLastHost(read("local", LAST_HOST_KEY));
    setLoggedIn(hasSessionCookie(document.cookie));
    const draft = prefilledSiteFromHash(window.location.hash);
    if (draft) {
      setValue(draft);
      return;
    }
    if (window.location.hash === "#exemplo") {
      let active = true;
      void import("@/lib/sample-report").then(({ sampleReport }) => {
        if (active) setState({ phase: "report", report: sampleReport(lang), isMock: true });
      });
      return () => { active = false; booted.current = false; };
    }
    const fromLink = urlFromSearch(window.location.search);
    if (fromLink) {
      // tira o ?url= da barra: recarregar a página mostra o relatório guardado, não roda outra análise
      window.history.replaceState(null, "", window.location.pathname);
      void start(fromLink);
      return;
    }
    const saved = parseSavedAudit(read("session", SAVED_AUDIT_KEY), lang);
    if (saved) {
      setValue(displayHost(saved.url));
      setState({ phase: "report", report: saved.report, isMock: false, restoredAt: saved.savedAt });
    }
  }, [lang, start]);

  // Relatório na tela: o foco vai para o título (o nome do site), para leitor de tela e teclado.
  useEffect(() => {
    if (state.phase !== "report") return;
    window.scrollTo({ top: 0 });
    const h = reportRef.current?.querySelector("h1");
    if (h) {
      h.setAttribute("tabindex", "-1");
      h.focus({ preventScroll: true });
    }
  }, [state]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const url = normalizeUrl(value);
    if (!url) {
      setState({ phase: "idle", error: t.invalid });
      return;
    }
    const comp = competitorValue.trim() ? normalizeUrl(competitorValue) : null;
    if (competitorValue.trim() && !comp) {
      setState({ phase: "idle", error: t.invalid });
      return;
    }
    void start(url, comp ?? undefined);
  }

  function reset() {
    if (state.phase === "report" && state.isMock && window.location.hash === "#exemplo") {
      window.history.replaceState(null, "", window.location.pathname);
    } else {
      write("session", SAVED_AUDIT_KEY, null);
    }
    setState({ phase: "idle" });
  }

  if (state.phase === "report") {
    const when = state.restoredAt
      ? `${formatDate(state.restoredAt, localeOf(lang))}, ${new Date(state.restoredAt).toLocaleTimeString(localeOf(lang), { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}`
      : null;
    return (
      <main id="conteudo" className="wrap app-main" ref={reportRef}>
        {when && <p className="restored-note">{t.restored(when)}</p>}
        <Report
          report={state.report}
          isMock={state.isMock}
          lang={lang}
          actions={
            <button type="button" className="btn btn-ghost" onClick={reset}>
              {t.again}
            </button>
          }
        />
      </main>
    );
  }

  const form = (
    <form className="aud-form" onSubmit={onSubmit} noValidate>
      <label htmlFor="aud-url" className="vlabel">
        {t.label}
      </label>
      <div className="field">
        <input
          id="aud-url"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={t.placeholder}
          autoComplete="url"
          inputMode="url"
          aria-invalid={state.phase === "idle" && !!state.error}
          aria-describedby={state.phase === "idle" && state.error ? "aud-err" : undefined}
        />
        <button type="submit" className="btn btn-solid">
          {t.submit} <Arrow />
        </button>
      </div>
      <div className="field-comp">
        <label htmlFor="aud-comp" className="vlabel">
          {t.compLabel}
        </label>
        <input
          id="aud-comp"
          value={competitorValue}
          onChange={(e) => setCompetitorValue(e.target.value)}
          placeholder={t.compPlaceholder}
          autoComplete="url"
          inputMode="url"
        />
      </div>
      {state.phase === "idle" && state.error && (
        <p id="aud-err" className="pay-err" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );

  return (
    <main id="conteudo" tabIndex={-1}>
      <div className="hero">
        <Constellation />
        <section className="wrap hero-in" aria-labelledby="aud-title">
          <div>
            <p className="eyebrow">{t.eyebrow}</p>
            <h1 id="aud-title">{t.title}</h1>
            <p className="sub">{t.sub}</p>
            {state.phase === "scanning" ? (
              <Scanning url={state.url} lang={lang} />
            ) : state.phase === "failed" ? (
              <>
                <FailureCard
                  failure={state.failure}
                  url={state.url}
                  lang={lang}
                  lastHost={lastHost}
                  loggedIn={loggedIn}
                  onRetry={(u) => void start(u)}
                />
                {state.failure.kind === "site" && <p className="side-note fail-edit">{t.edit}</p>}
                {form}
              </>
            ) : (
              form
            )}
          </div>

          <div className="ticket-wrap">
            <div className="ticket">
              <p className="vlabel">{t.whatChecks}</p>
              <ul className="aud-checks">
                {t.checks.map((c) => (
                  <li key={c}>
                    <Check />
                    {c}
                  </li>
                ))}
              </ul>
              <div className="aud-gets">
                <p className="vlabel">{t.youGet}</p>
                <p>{t.gets(href(lang, "pricing"))}</p>
              </div>
            </div>
          </div>
        </section>
      </div>
      {children}
    </main>
  );
}
