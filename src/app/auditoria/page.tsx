"use client";

import Link from "next/link";
import { useState } from "react";
import { Arrow, Check, Constellation } from "@/components/hedo/chrome";
import { Report } from "@/components/report/Report";
import { normalizeUrl, runAudit } from "@/lib/run-audit";
import type { AuditReport } from "@/lib/report-types";

type State =
  | { phase: "idle"; error?: string }
  | { phase: "scanning"; url: string }
  | { phase: "report"; report: AuditReport; isMock: boolean };

const CHECKS = [
  "Rastreamento e indexação no Google",
  "Títulos, descrições e cabeçalhos",
  "Links quebrados e redirecionamentos",
  "Velocidade e celular",
  "HTTPS e segurança",
  "Dados estruturados",
];

const STEPS = [
  "Abrindo o site e checando o HTTPS",
  "Lendo robots.txt e sitemap",
  "Rastreando as páginas",
  "Checando indexação e canonicals",
  "Medindo a velocidade",
  "Validando dados estruturados",
  "Montando o relatório",
];

function Scanning({ url }: { url: string }) {
  const host = url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return (
    <div className="scan" role="status" aria-live="polite">
      <p className="vlabel">Analisando</p>
      <p className="scan-host">{host}</p>
      <div className="r-meter scan-bar" aria-hidden="true">
        <i />
      </div>
      <ul>
        {STEPS.map((s, i) => (
          <li key={s} style={{ ["--i" as string]: i }}>
            {s}
          </li>
        ))}
      </ul>
      <p className="side-note">Pode levar até 1 minuto em sites maiores. Não feche a página.</p>
    </div>
  );
}

export default function Auditoria() {
  const [state, setState] = useState<State>({ phase: "idle" });
  const [value, setValue] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const url = normalizeUrl(value);
    if (!url) {
      setState({ phase: "idle", error: "Digite um endereço válido, por exemplo: seusite.com.br" });
      return;
    }
    setState({ phase: "scanning", url });
    try {
      const { report, isMock } = await runAudit(url);
      setState({ phase: "report", report, isMock });
      window.scrollTo({ top: 0 });
    } catch (err) {
      setState({ phase: "idle", error: err instanceof Error ? err.message : "Não foi possível analisar esse site." });
    }
  }

  if (state.phase === "report") {
    return (
      <main id="conteudo" className="wrap app-main">
        <Report
          report={state.report}
          isMock={state.isMock}
          actions={
            <button type="button" className="btn btn-ghost" onClick={() => setState({ phase: "idle" })}>
              Nova análise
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
            <p className="eyebrow">Auditoria de SEO grátis</p>
            <h1 id="aud-title">
              Veja o que impede seu site de <em>aparecer no Google</em>.
            </h1>
            <p className="sub">
              Cole o endereço do site. A Hedoseo rastreia as páginas, mostra os erros em ordem de impacto e quanto eles
              podem estar custando em R$.
            </p>
            {state.phase === "scanning" ? (
              <Scanning url={state.url} />
            ) : (
              <form className="aud-form" onSubmit={onSubmit} noValidate>
                <label htmlFor="aud-url" className="vlabel">
                  Endereço do site
                </label>
                <div className="field">
                  <input
                    id="aud-url"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="seusite.com.br"
                    autoComplete="url"
                    inputMode="url"
                    aria-invalid={!!state.error}
                    aria-describedby={state.error ? "aud-err" : undefined}
                  />
                  <button type="submit" className="btn btn-solid">
                    Analisar <Arrow />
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
              <p className="vlabel">O que a auditoria verifica</p>
              <ul className="aud-checks">
                {CHECKS.map((c) => (
                  <li key={c}>
                    <Check />
                    {c}
                  </li>
                ))}
              </ul>
              <div className="aud-gets">
                <p className="vlabel">E você recebe</p>
                <p>
                  A nota de 0 a 100, a perda estimada em R$ e a lista de problemas, com a correção pronta de uma
                  melhoria simples como amostra. Nos <Link href="/precos">planos pagos</Link>, todos os problemas vêm
                  com correção e prompts para IA.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
