"use client";

import Link from "next/link";
import { useState } from "react";
import { Arrow, Check, Constellation } from "@/components/hedo/chrome";
import { Report } from "@/components/report/Report";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { normalizeUrl, runAudit } from "@/lib/run-audit";
import type { AuditReport } from "@/lib/report-types";

type State =
  | { phase: "idle"; error?: string }
  | { phase: "scanning"; url: string }
  | { phase: "report"; report: AuditReport; isMock: boolean };

const COPY = {
  pt: {
    checks: [
      "Rastreamento e indexação no Google",
      "Títulos, descrições e cabeçalhos",
      "Links quebrados e redirecionamentos",
      "Velocidade e celular",
      "HTTPS e segurança",
      "Dados estruturados",
    ],
    steps: [
      "Abrindo o site e checando o HTTPS",
      "Lendo robots.txt e sitemap",
      "Rastreando as páginas",
      "Checando indexação e canonicals",
      "Medindo a velocidade",
      "Validando dados estruturados",
      "Montando o relatório",
    ],
    analyzing: "Analisando",
    longNote: "Pode levar até 1 minuto em sites maiores. Não feche a página.",
    invalid: "Digite um endereço válido, por exemplo: seusite.com.br",
    failed: "Não foi possível analisar esse site.",
    again: "Nova análise",
    eyebrow: "Auditoria de SEO grátis",
    title: (
      <>
        Veja o que impede seu site de <em>aparecer no Google</em>.
      </>
    ),
    sub: "Cole o endereço do site. A Hedoseo rastreia as páginas, mostra os erros em ordem de impacto e quanto eles podem estar custando em R$.",
    label: "Endereço do site",
    placeholder: "seusite.com.br",
    submit: "Analisar",
    whatChecks: "O que a auditoria verifica",
    youGet: "E você recebe",
    gets: (pricing: string) => (
      <>
        A nota de 0 a 100, a perda estimada em R$ e a lista de problemas, com a correção pronta de uma melhoria simples
        como amostra. Nos <Link href={pricing}>planos pagos</Link>, todos os problemas vêm com correção e prompts para IA.
      </>
    ),
  },
  en: {
    checks: [
      "Google crawling and indexing",
      "Titles, descriptions and headings",
      "Broken links and redirects",
      "Speed and mobile",
      "HTTPS and security",
      "Structured data",
    ],
    steps: [
      "Opening the site and checking HTTPS",
      "Reading robots.txt and sitemap",
      "Crawling the pages",
      "Checking indexing and canonicals",
      "Measuring speed",
      "Validating structured data",
      "Building the report",
    ],
    analyzing: "Analyzing",
    longNote: "This can take up to a minute on larger sites. Don't close the page.",
    invalid: "Enter a valid address, for example: yoursite.com",
    failed: "We couldn't analyze this site.",
    again: "New audit",
    eyebrow: "Free SEO audit",
    title: (
      <>
        See what keeps your site from <em>showing up on Google</em>.
      </>
    ),
    sub: "Paste your site's address. Hedoseo crawls the pages, lists the issues by impact and estimates how much they may be costing you.",
    label: "Website address",
    placeholder: "yoursite.com",
    submit: "Analyze",
    whatChecks: "What the audit checks",
    youGet: "What you get",
    gets: (pricing: string) => (
      <>
        A score from 0 to 100, the estimated loss and the list of issues, with the ready-made fix for one simple
        improvement as a sample. On <Link href={pricing}>paid plans</Link>, every issue comes with a fix and AI prompts.
      </>
    ),
  },
};

function Scanning({ url, lang }: { url: string; lang: Lang }) {
  const t = COPY[lang];
  const host = url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return (
    <div className="scan" role="status" aria-live="polite">
      <p className="vlabel">{t.analyzing}</p>
      <p className="scan-host">{host}</p>
      <div className="r-meter scan-bar" aria-hidden="true">
        <i />
      </div>
      <ul>
        {t.steps.map((s, i) => (
          <li key={s} style={{ ["--i" as string]: i }}>
            {s}
          </li>
        ))}
      </ul>
      <p className="side-note">{t.longNote}</p>
    </div>
  );
}

/** Página da auditoria completa (/auditoria e /en/audit). */
export function AuditPage({ lang = "pt" }: { lang?: Lang }) {
  const t = COPY[lang];
  const [state, setState] = useState<State>({ phase: "idle" });
  const [value, setValue] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const url = normalizeUrl(value);
    if (!url) {
      setState({ phase: "idle", error: t.invalid });
      return;
    }
    setState({ phase: "scanning", url });
    try {
      const { report, isMock } = await runAudit(url, lang);
      setState({ phase: "report", report, isMock });
      window.scrollTo({ top: 0 });
    } catch (err) {
      setState({ phase: "idle", error: err instanceof Error ? err.message : t.failed });
    }
  }

  if (state.phase === "report") {
    return (
      <main id="conteudo" className="wrap app-main">
        <Report
          report={state.report}
          isMock={state.isMock}
          lang={lang}
          actions={
            <button type="button" className="btn btn-ghost" onClick={() => setState({ phase: "idle" })}>
              {t.again}
            </button>
          }
        />
      </main>
    );
  }

  return (
    <main id="conteudo">
      <div className="hero">
        <Constellation />
        <section className="wrap hero-in" aria-labelledby="aud-title">
          <div>
            <p className="eyebrow">{t.eyebrow}</p>
            <h1 id="aud-title">{t.title}</h1>
            <p className="sub">{t.sub}</p>
            {state.phase === "scanning" ? (
              <Scanning url={state.url} lang={lang} />
            ) : (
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
                    aria-invalid={!!state.error}
                    aria-describedby={state.error ? "aud-err" : undefined}
                  />
                  <button type="submit" className="btn btn-solid">
                    {t.submit} <Arrow />
                  </button>
                </div>
                {state.error && (
                  <p id="aud-err" className="pay-err" role="alert">
                    {state.error}
                  </p>
                )}
              </form>
            )}
          </div>

          <div className="ticket-wrap" aria-hidden={state.phase === "scanning"}>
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
    </main>
  );
}
