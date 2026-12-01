import type { Metadata } from "next";
import Link from "next/link";
import { PIX_PERIOD_DAYS, PLANS, type PlanId } from "@/lib/billing/plans";
import { getCurrentUser } from "@/lib/supabase/server";
import { CheckoutButtons } from "./CheckoutButtons";
import { PromptTabs, Reveal } from "./client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Planos e preços da ferramenta de SEO",
  description:
    "Comece grátis e assine quando precisar de mais: correção pronta e prompts para IA em todos os problemas, perda estimada em R$, reauditoria semanal e mais sites. Pague com cartão ou Pix.",
  alternates: { canonical: "/precos" },
};

const n = new Intl.NumberFormat("pt-BR");

const Check = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12 5 5 9-10" />
  </svg>
);
const Dash = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 12h10" />
  </svg>
);
const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const sites = (k: number) => (k === 1 ? "1 site" : `${n.format(k)} sites`);

/** Cada valor da tabela: true = incluso, false = não, texto = detalhe. */
type Cell = boolean | string;
const ORDER: PlanId[] = ["free", "pro", "agency"];
const { free, pro, agency } = PLANS;

const ROWS: { label: string; hint?: string; values: [Cell, Cell, Cell] }[] = [
  { label: "Auditorias por mês", values: [n.format(free.limits.auditsPerMonth), n.format(pro.limits.auditsPerMonth), n.format(agency.limits.auditsPerMonth)] },
  { label: "Páginas por auditoria", values: [n.format(free.limits.maxPagesPerAudit), n.format(pro.limits.maxPagesPerAudit), n.format(agency.limits.maxPagesPerAudit)] },
  { label: "Sites por mês", values: [sites(free.limits.maxSitesPerMonth), sites(pro.limits.maxSitesPerMonth), sites(agency.limits.maxSitesPerMonth)] },
  { label: "Erros técnicos de SEO", hint: "Indexação, títulos, links, velocidade, dados estruturados", values: [true, true, true] },
  { label: "Perda estimada em R$", hint: "Quanto cada problema pode estar custando", values: [true, true, true] },
  { label: "Reauditoria semanal", hint: "Com alerta por e‑mail quando algo piora", values: [true, true, true] },
  { label: "Correção pronta para colar", hint: "O código certo de cada página afetada", values: ["Só o problema mais importante", "Todos os problemas", "Todos os problemas"] },
  { label: "Prompts para IA", hint: "Editor de código, ChatGPT ou Gemini, servidor e textos", values: ["Só o problema mais importante", "Todos os problemas", "Todos os problemas"] },
  { label: "Relatórios com a sua marca", values: [false, false, "Em breve"] },
];

function CellView({ v }: { v: Cell }) {
  if (v === true)
    return (
      <>
        <Check />
        <span className="sr-only">Incluso</span>
      </>
    );
  if (v === false) return <span aria-label="Não incluso">—</span>;
  return <>{v}</>;
}

export default async function Precos() {
  const { user } = await getCurrentUser();

  return (
    <Reveal>
      <header className="top">
        <Link className="logo" href="/" aria-label="Hedoseo, início">
          <svg viewBox="0 0 26 26" fill="none" aria-hidden="true">
            <path d="M4 3v20M4 13h12M16 3v20" stroke="currentColor" strokeWidth="2" />
            <circle cx="21.5" cy="5" r="2.2" fill="#c2a878" />
          </svg>
          <span>
            <b>HEDOSEO</b>
            <small lang="en">SEO PLATFORM</small>
          </span>
        </Link>
        <nav className="nav" aria-label="Principal">
          <Link className="hide-m" href="/">
            Início
          </Link>
          <Link className="hide-m" href="/#como-funciona">
            Como funciona
          </Link>
          <Link href="/precos" aria-current="page">
            Planos
          </Link>
          <Link href={user ? "/painel" : "/entrar"}>{user ? "Painel" : "Entrar"}</Link>
        </nav>
        <Link className="corner" href="/auditoria">
          <span>Analisar grátis</span>
        </Link>
      </header>

      <main id="conteudo">
        <section className="intro" aria-labelledby="precos-title">
          <span className="ghost" aria-hidden="true">
            Planos
          </span>
          <div className="wrap intro-head">
            <div>
              <p className="eyebrow" data-fx>
                Planos e preços
              </p>
              <h1 id="precos-title" data-fx style={{ ["--d" as string]: 100 }}>
                Comece grátis. <em>Assine quando</em> quiser mais.
              </h1>
            </div>
            <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
              Todos os planos encontram os erros do site e mostram quanto eles custam em R$. A diferença está no que vem
              depois: <strong>no Pro, cada problema chega com a correção pronta e um prompt para a IA que você já usa.</strong>
            </p>
          </div>
        </section>

        <section className="plans" aria-label="Planos">
          <div className="wrap plan-grid">
            <article className="plan" data-fx aria-labelledby="p-free">
              <h2 id="p-free">{free.name}</h2>
              <p className="price">
                <b>R$ 0</b>
                <small>/mês</small>
              </p>
              <p className="for">Para conhecer a Hedoseo.</p>
              <ul>
                <li>
                  <Check />
                  <span>
                    <strong>{n.format(free.limits.auditsPerMonth)} auditorias</strong> por mês
                  </span>
                </li>
                <li>
                  <Check />
                  Até {n.format(free.limits.maxPagesPerAudit)} páginas por auditoria
                </li>
                <li>
                  <Check />
                  {sites(free.limits.maxSitesPerMonth)}
                </li>
                <li>
                  <Check />
                  Perda estimada em R$
                </li>
                <li>
                  <Check />
                  Reauditoria semanal com alerta por e‑mail
                </li>
                <li>
                  <Check />
                  Correção pronta e prompts do problema mais importante
                </li>
                <li className="no">
                  <Dash />
                  Correções e prompts dos outros problemas
                </li>
              </ul>
              <div className="actions">
                <Link className="btn btn-ghost" href={user ? "/auditoria" : "/entrar"}>
                  {user ? "Auditar um site" : "Criar conta grátis"}
                </Link>
              </div>
            </article>

            <article className="plan best" data-fx style={{ ["--d" as string]: 150 }} aria-labelledby="p-pro">
              <span className="badge">Com prompts</span>
              <h2 id="p-pro">{pro.name}</h2>
              <p className="price">
                <b>R$ {n.format(pro.priceBRL)}</b>
                <small>/mês</small>
              </p>
              <p className="for">Para quem cuida do próprio site.</p>
              <ul>
                <li className="key">
                  <Check />
                  <span>
                    <strong>Correção pronta em todos os problemas</strong>: o código certo para colar em cada página
                    afetada
                  </span>
                </li>
                <li className="key">
                  <Check />
                  <span>
                    <strong>Prompts para IA por ferramenta</strong>: editor de código, ChatGPT ou Gemini, servidor e
                    textos
                  </span>
                </li>
                <li>
                  <Check />
                  <span>
                    <strong>{n.format(pro.limits.auditsPerMonth)} auditorias</strong> por mês
                  </span>
                </li>
                <li>
                  <Check />
                  Até {n.format(pro.limits.maxPagesPerAudit)} páginas por auditoria
                </li>
                <li>
                  <Check />
                  {sites(pro.limits.maxSitesPerMonth)}
                </li>
                <li>
                  <Check />
                  Perda estimada em R$
                </li>
                <li>
                  <Check />
                  Reauditoria semanal com alerta por e‑mail
                </li>
              </ul>
              <CheckoutButtons plan="pro" planName={pro.name} loggedIn={!!user} primary />
            </article>

            <article className="plan" data-fx style={{ ["--d" as string]: 300 }} aria-labelledby="p-agency">
              <h2 id="p-agency">{agency.name}</h2>
              <p className="price">
                <b>R$ {n.format(agency.priceBRL)}</b>
                <small>/mês</small>
              </p>
              <p className="for">Para quem cuida de vários clientes.</p>
              <ul>
                <li>
                  <Check />
                  <span>
                    <strong>Tudo do Pro</strong>, com mais volume
                  </span>
                </li>
                <li>
                  <Check />
                  <span>
                    <strong>{n.format(agency.limits.auditsPerMonth)} auditorias</strong> por mês
                  </span>
                </li>
                <li>
                  <Check />
                  Até {n.format(agency.limits.maxPagesPerAudit)} páginas por auditoria
                </li>
                <li>
                  <Check />
                  {sites(agency.limits.maxSitesPerMonth)}
                </li>
                <li>
                  <Check />
                  Correção pronta e prompts em todos os sites
                </li>
                <li>
                  <Check />
                  <span>
                    Relatórios com a sua marca <span className="soon">Em breve</span>
                  </span>
                </li>
              </ul>
              <CheckoutButtons plan="agency" planName={agency.name} loggedIn={!!user} primary={false} />
            </article>
          </div>
        </section>

        <section className="section" aria-labelledby="exemplo-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow" data-fx>
                  Na prática
                </p>
                <h2 id="exemplo-title" data-fx style={{ ["--d" as string]: 100 }}>
                  O mesmo problema, <em>nos dois planos</em>.
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                No Grátis você sabe o que está errado. No Pro você recebe o texto pronto para colar no editor ou na IA, e
                ela faz a correção com você.
              </p>
            </div>

            <div className="unlock" data-fx>
              <div className="unlock-head">
                <p className="vlabel">Exemplo de auditoria</p>
                <h3>
                  Títulos duplicados <span>em 3 páginas de lojaexemplo.com.br</span>
                </h3>
              </div>
              <div className="unlock-grid">
                <div className="side free">
                  <p className="side-tag">Grátis</p>
                  <p className="side-txt">
                    Você vê o problema, as páginas afetadas e o que deve ser feito:{" "}
                    <q>Dê a cada página um título único que descreva seu conteúdo específico.</q>
                  </p>
                  <div className="locked">
                    <div className="locked-lines" aria-hidden="true">
                      <i />
                      <i />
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
                      A correção pronta deste problema, com o código para colar e os prompts para IA, está no plano Pro.
                    </p>
                  </div>
                  <p className="side-note">
                    No Grátis, só o problema mais importante de cada auditoria vem com a correção e os prompts.
                  </p>
                </div>
                <div className="side pro">
                  <p className="side-tag">Pro</p>
                  <PromptTabs />
                  <p className="side-note">
                    Este é o prompt que a Hedoseo gera, só com o site trocado por um exemplo. No seu, vêm o endereço, o
                    código e as páginas do seu site.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" aria-labelledby="inclui-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow" data-fx>
                  Comparação
                </p>
                <h2 id="inclui-title" data-fx style={{ ["--d" as string]: 100 }}>
                  O que cada plano <em>inclui</em>.
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                As auditorias e os sites contam por mês e voltam a zero no dia 1.
              </p>
            </div>

            <div className="cmp" role="table" aria-label="O que cada plano inclui" data-fx>
              <div className="cmp-row head" role="row">
                <span className="blank" role="columnheader">
                  <span className="sr-only">Recurso</span>
                </span>
                {ORDER.map((id) => (
                  <span key={id} role="columnheader" className={id === "pro" ? "pro" : undefined}>
                    {PLANS[id].name}
                  </span>
                ))}
              </div>
              {ROWS.map((r) => (
                <div className="cmp-row" role="row" key={r.label}>
                  <div className="cmp-label" role="rowheader">
                    <b>{r.label}</b>
                    {r.hint && <small>{r.hint}</small>}
                  </div>
                  {r.values.map((v, i) => (
                    <div
                      key={ORDER[i]}
                      role="cell"
                      className={`cmp-val${ORDER[i] === "pro" ? " pro" : ""}${v === false ? " dim" : ""}`}
                    >
                      <CellView v={v} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section" aria-labelledby="pagar-title">
          <div className="wrap">
            <div className="section-head">
              <div>
                <p className="eyebrow" data-fx>
                  Pagamento
                </p>
                <h2 id="pagar-title" data-fx style={{ ["--d" as string]: 100 }}>
                  Cartão ou <em>Pix</em>.
                </h2>
              </div>
              <p className="lead" data-fx style={{ ["--d" as string]: 250 }}>
                O pagamento é feito pelo Mercado Pago. Você precisa estar com a conta criada; se não estiver, a Hedoseo
                pede o login e volta para esta página.
              </p>
            </div>
            <div className="pay">
              <div className="pay-card" data-fx>
                <h3>Cartão</h3>
                <p>Renova sozinho todo mês até você cancelar.</p>
              </div>
              <div className="pay-card" data-fx style={{ ["--d" as string]: 120 }}>
                <h3>Pix</h3>
                <p>
                  Cada pagamento libera {PIX_PERIOD_DAYS} dias do plano. Não renova sozinho: quando acabar, você paga de
                  novo se quiser continuar.
                </p>
              </div>
              <div className="pay-card" data-fx style={{ ["--d" as string]: 240 }}>
                <h3>Liberação</h3>
                <p>O plano é liberado na sua conta assim que o Mercado Pago confirma o pagamento.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="end" aria-labelledby="fim-title">
          <div className="wrap">
            <h2 id="fim-title" data-fx>
              Veja primeiro o que <em>está errado</em> no seu site.
            </h2>
            <p data-fx style={{ ["--d" as string]: 120 }}>
              A auditoria grátis mostra os erros e a perda em R$. Depois você decide se o Pro vale para você.
            </p>
            <div data-fx style={{ ["--d" as string]: 220 }}>
              <Link className="btn btn-solid" href="/auditoria">
                Analisar meu site grátis <Arrow />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <span>© 2026 Hedoseo</span>
          <nav aria-label="Links do rodapé">
            <Link href="/auditoria">Auditoria de SEO grátis</Link>
            <Link href="/guia">Guias de SEO</Link>
            <Link href="/">Início</Link>
          </nav>
        </div>
      </footer>
    </Reveal>
  );
}
