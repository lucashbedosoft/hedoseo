"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { AuditReport, FixItem, FixPrompt, GeoSummary, Issue, LossRange, Severity } from "@/lib/report-types";
import { CATEGORY_LABEL, SEVERITY_META, scoreLabel } from "@/lib/report-meta";
import { PLANS } from "@/lib/billing/plans";
import { trackClick } from "@/lib/track-client";

const PRO = PLANS.pro.limits;
const STARTER_PRICE = PLANS.starter.priceBRL;

const GEO_STATUS = { pass: "Pronto", warn: "Parcial", fail: "Corrigir", unknown: "Sem dados" } as const;

/** Bloco de GEO: o site está pronto para ser lido e citado por ChatGPT, Gemini, Claude e Perplexity? */
function GeoBlock({ geo }: { geo: GeoSummary }) {
  return (
    <section className="r-geo" aria-labelledby="geo-title">
      <div className="r-geo-head">
        <div>
          <p className="vlabel">GEO · Otimização para IAs</p>
          <h2 id="geo-title">O site está pronto para ChatGPT, Gemini e Claude?</h2>
          <p>
            Conferimos se as IAs conseguem ler o site e entender quem você é. As correções de cada item estão na lista
            de problemas, na área Busca com IA.
          </p>
        </div>
        <p className="r-geo-score">
          <b>
            {geo.passed}
            <small>/{geo.total}</small>
          </b>
          <span>itens prontos</span>
        </p>
      </div>
      <ul>
        {geo.items.map((i) => (
          <li key={i.id} className={`geo-${i.status}`}>
            <span className="geo-tag">{GEO_STATUS[i.status]}</span>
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

const brl = (v: number) => `R$ ${Math.round(v).toLocaleString("pt-BR")}`;
const mid = (l: LossRange) => (l.minBRL + l.maxBRL) / 2;
const scoreTone = (s: number) => (s >= 85 ? "good" : s >= 60 ? "mid" : "bad");

const SEV_ORDER: Severity[] = ["critical", "warning", "notice"];
const KIND_LABEL: Record<FixItem["kind"], string> = {
  html: "Cole no HTML da página",
  file: "Arquivo novo",
  server: "Configuração do servidor",
  text: "Texto",
};

function CopyButton({ text, label = "Copiar" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="pcopy"
      onClick={() => navigator.clipboard?.writeText(text).then(() => setDone(true))}
    >
      {done ? "Copiado" : label}
    </button>
  );
}

function Prompts({ prompts }: { prompts: FixPrompt[] }) {
  const [active, setActive] = useState(0);
  const p = prompts[Math.min(active, prompts.length - 1)];
  return (
    <div className="r-block">
      <p className="vlabel">Prompts para IA</p>
      <div className="ptabs" role="tablist" aria-label="Para qual ferramenta">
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
        <CopyButton text={p.prompt} label="Copiar prompt" />
      </div>
    </div>
  );
}

function IssueBody({ issue }: { issue: Issue }) {
  const fix = issue.fix;
  return (
    <div className="r-body">
      <p className="r-desc">{issue.description}</p>
      <div className="r-rec">
        <p className="vlabel">O que fazer</p>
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
              {fix.howTo} <Link href="/precos" onClick={() => trackClick("unlock_click")}>Desbloquear a partir de R$&nbsp;{STARTER_PRICE}/mês</Link>
            </span>
          </p>
        </div>
      )}

      {fix && !fix.locked && (
        <>
          <div className="r-block">
            <p className="vlabel">Conserta pra mim</p>
            <p className="r-howto">{fix.howTo}</p>
            {fix.items.map((it, i) => (
              <div className="r-code" key={i}>
                <p className="r-code-head">
                  <b>{it.label}</b>
                  <span>{KIND_LABEL[it.kind]}</span>
                </p>
                {it.url && <p className="r-url">{it.url}</p>}
                <div className="pbox">
                  <pre tabIndex={0}>{it.code}</pre>
                  <CopyButton text={it.code} />
                </div>
              </div>
            ))}
            {fix.moreItems > 0 && <p className="side-note">E mais {fix.moreItems} páginas com a mesma correção.</p>}
          </div>
          {fix.prompts.length > 0 && <Prompts prompts={fix.prompts} />}
        </>
      )}

      <div className="r-block">
        <p className="vlabel">Páginas afetadas</p>
        <ul className="r-urls">
          {issue.affectedUrls.slice(0, 10).map((u) => (
            <li key={u}>{u}</li>
          ))}
          {issue.affectedUrls.length > 10 && <li className="more">+ {issue.affectedUrls.length - 10} outras</li>}
        </ul>
      </div>
    </div>
  );
}

/**
 * Relatório completo no visual da home: nota, perda em R$, categorias e a lista de problemas
 * com a correção pronta e os prompts (ou o aviso de que estão no Pro).
 */
export function Report({
  report,
  isMock,
  actions,
  showHead = true,
}: {
  report: AuditReport;
  isMock?: boolean;
  /** botões do topo, ex: "Nova análise" */
  actions?: React.ReactNode;
  /** false quando a página já mostra o site e a data (ex: página do site no painel) */
  showHead?: boolean;
}) {
  const [filter, setFilter] = useState<Severity | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const host = report.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const counts = useMemo(() => {
    const c: Record<Severity, number> = { critical: 0, warning: 0, notice: 0 };
    report.issues.forEach((i) => c[i.severity]++);
    return c;
  }, [report.issues]);
  const visible = useMemo(
    () =>
      report.issues
        .filter((i) => filter === "all" || i.severity === filter)
        .sort((a, b) => SEVERITY_META[a.severity].order - SEVERITY_META[b.severity].order || (b.loss ? mid(b.loss) : 0) - (a.loss ? mid(a.loss) : 0)),
    [report.issues, filter],
  );
  const locked = report.issues.filter((i) => i.fix?.locked).length;
  const tone = scoreTone(report.score);

  return (
    <div className="report">
      {showHead && (
      <div className="r-head">
        <div className="min-w-0">
          <p className="eyebrow">Relatório técnico</p>
          <h1 className="r-host">{host}</h1>
          <p className="r-date">
            {new Date(report.scannedAt).toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Sao_Paulo" })}
            {" · "}
            {report.pagesCrawled} {report.pagesCrawled === 1 ? "página analisada" : "páginas analisadas"}
            {isMock && <span className="soon">dados de exemplo</span>}
          </p>
        </div>
        {actions && <div className="r-actions">{actions}</div>}
      </div>
      )}

      <div className="r-summary">
        <div className={`r-card r-score ${tone}`}>
          <p className="vlabel">Nota de SEO</p>
          <p className="r-big">
            {report.score}
            <small>/100</small>
          </p>
          <p className="r-tone">{scoreLabel(report.score)}</p>
          <div className="r-meter" aria-hidden="true">
            <i style={{ width: `${report.score}%` }} />
          </div>
        </div>

        <div className="r-card r-loss">
          <p className="vlabel">Você pode estar perdendo</p>
          {report.loss && report.loss.maxBRL > 0 ? (
            <>
              <p className="r-big">
                {brl(mid(report.loss))}
                <small>/mês</small>
              </p>
              <p className="r-note">
                Estimativa: entre {brl(report.loss.minBRL)} e {brl(report.loss.maxBRL)} por mês, cerca de{" "}
                {report.loss.visits.toLocaleString("pt-BR")} visitas.
              </p>
            </>
          ) : (
            <p className="r-note">Não encontramos problemas que estejam custando visitas ao seu site.</p>
          )}
        </div>

        <div className="r-card r-counts">
          {SEV_ORDER.map((s) => (
            <p key={s} className={`sev-${s}`}>
              <b>{counts[s]}</b>
              <span>{SEVERITY_META[s].label}</span>
            </p>
          ))}
        </div>
      </div>

      <div className="r-cats">
        {report.categories.map((c) => (
          <div key={c.category} className={`r-cat ${scoreTone(c.score)}`}>
            <p>
              <span>{CATEGORY_LABEL[c.category]}</span>
              <b>{c.score}</b>
            </p>
            <div className="r-meter" aria-hidden="true">
              <i style={{ width: `${c.score}%` }} />
            </div>
          </div>
        ))}
      </div>

      {report.geo && <GeoBlock geo={report.geo} />}

      <div className="r-issues-head">
        <div>
          <h2>Problemas encontrados</h2>
          <p>Em ordem de impacto. Abra um problema para ver a correção.</p>
        </div>
        <div className="ptabs" role="tablist" aria-label="Filtrar por gravidade">
          <button type="button" role="tab" aria-selected={filter === "all"} onClick={() => setFilter("all")}>
            Todos {report.issues.length}
          </button>
          {SEV_ORDER.map((s) => (
            <button key={s} type="button" role="tab" aria-selected={filter === s} onClick={() => setFilter(s)}>
              {SEVERITY_META[s].label} {counts[s]}
            </button>
          ))}
        </div>
      </div>

      {locked > 0 && (
        <div className="r-upsell">
          <div>
            <p>
              <b>
                {locked} {locked === 1 ? "problema tem" : "problemas têm"} correção pronta nos planos pagos, a partir de
                R$&nbsp;{STARTER_PRICE}/mês.
              </b>{" "}
              No Grátis, só uma melhoria simples vem com a correção, como amostra.
            </p>
            <ul>
              <li>O código certo para colar em cada página afetada</li>
              <li>Prompts para editor de código, ChatGPT ou Gemini, servidor e textos</li>
              <li>Reauditoria semanal com alerta por e‑mail quando a nota cai</li>
              <li>No Pro, auditoria mais funda: até {PRO.maxPagesPerAudit.toLocaleString("pt-BR")} páginas e {PRO.crawl.maxDepth} níveis de links</li>
            </ul>
          </div>
          <Link className="btn btn-solid" href="/precos" onClick={() => trackClick("unlock_click")}>
            Desbloquear correções
          </Link>
        </div>
      )}

      {visible.length === 0 ? (
        <p className="r-empty">Nenhum problema nesta gravidade.</p>
      ) : (
        <ul className="r-list">
          {visible.map((issue) => {
            const isOpen = open === issue.id;
            return (
              <li key={issue.id} className={`r-issue sev-${issue.severity}${isOpen ? " open" : ""}`}>
                <button type="button" className="r-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : issue.id)}>
                  <span className="r-sev">{SEVERITY_META[issue.severity].label}</span>
                  <span className="r-title">
                    <b>{issue.title}</b>
                    <small>
                      {CATEGORY_LABEL[issue.category]} · {issue.affectedUrls.length}{" "}
                      {issue.affectedUrls.length === 1 ? "página" : "páginas"}
                      {issue.fix && !issue.fix.locked && " · correção pronta"}
                    </small>
                  </span>
                  {issue.loss && issue.loss.maxBRL > 0 && (
                    <span className="r-iloss">
                      {brl(mid(issue.loss))}
                      <small>/mês</small>
                    </span>
                  )}
                  <svg className="r-chev" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
                {isOpen && <IssueBody issue={issue} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
