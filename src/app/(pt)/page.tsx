import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/hedo/chrome";
import { Shell } from "@/components/site/Shell";
import { PLANS } from "@/lib/billing/plans";
import { languageAlternates } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import { HomeScanner } from "@/components/home/HomeScanner";
import "@/components/home/home.css";

const TITLE = "Auditoria de SEO e GEO grátis em segundos | Hedoseo";
const DESCRIPTION =
  "Cole o endereço do site e veja em segundos o que impede você de aparecer no Google e de ser citado pelo ChatGPT, Perplexity e Gemini. Grátis e sem cadastro.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/", languages: languageAlternates("/") },
  openGraph: { url: "/", title: TITLE, description: DESCRIPTION },
  twitter: { title: TITLE, description: DESCRIPTION },
};

const SEARCH_CHECKS = [
  ["Title e meta description", "Presença e tamanho ideal para o resultado da busca"],
  ["Hierarquia H1 a H3", "Um H1 claro e subtítulos sem pular nível"],
  ["Canonical e noindex", "A versão certa da página liberada para o Google"],
  ["OpenGraph", "Imagem e texto quando o link é compartilhado"],
  ["robots.txt e sitemap.xml", "O que os robôs podem ler e onde estão as páginas"],
  ["Tempo de resposta e HTTPS", "Servidor rápido e conexão segura"],
];
const AI_CHECKS = [
  ["Schema JSON-LD", "Organization, WebSite e outros tipos que identificam a marca"],
  ["Robôs de IA no robots.txt", "GPTBot, PerplexityBot, ClaudeBot e Google-Extended"],
  ["Conteúdo sem JavaScript", "O que robôs de IA, que não rodam JS, conseguem ler"],
  ["llms.txt e snippets", "Guia do site para IAs e permissão para citar trechos"],
];

const FAQ = [
  {
    q: "A análise grátis é real ou é uma amostra?",
    a: "É real. Nosso servidor abre a sua página inicial, lê o robots.txt e o sitemap.xml, mede o tempo de resposta e confere cada item da lista. Não usamos estimativas nem IA para inventar resultados.",
  },
  {
    q: "O que é GEO?",
    a: "Generative Engine Optimization: preparar o site para ser lido e citado por IAs como ChatGPT, Perplexity e Gemini. Dados estruturados (JSON-LD), robots.txt que libera os robôs de IA e conteúdo legível sem JavaScript são a base.",
  },
  {
    q: "Preciso instalar algo ou dar acesso ao site?",
    a: "Não. A análise lê só o que qualquer visitante vê. Nada é alterado no seu site.",
  },
  {
    q: "E se o meu site bloquear a análise?",
    a: "Mostramos o motivo técnico (firewall, certificado, servidor lento ou fora do ar) e o que fazer. Se o firewall barra a gente, vale conferir se não barra também o Google e as IAs.",
  },
];

const brl = (n: number) => `R$ ${n.toLocaleString("pt-BR")}`;
const brl2 = (n: number) => `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function Home() {
  const pro = PLANS.pro;
  return (
    <Shell className="home">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": `${SITE_URL}/#org`,
              name: "Hedoseo",
              url: `${SITE_URL}/`,
              logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png`, width: 512, height: 512 },
            },
            {
              "@type": "WebSite",
              "@id": `${SITE_URL}/#site`,
              name: "Hedoseo",
              url: `${SITE_URL}/`,
              inLanguage: "pt-BR",
              publisher: { "@id": `${SITE_URL}/#org` },
              description: DESCRIPTION,
            },
            {
              "@type": "SoftwareApplication",
              "@id": `${SITE_URL}/#app`,
              name: "Hedoseo",
              url: `${SITE_URL}/`,
              applicationCategory: "BusinessApplication",
              applicationSubCategory: "Ferramenta de SEO",
              operatingSystem: "Web",
              inLanguage: "pt-BR",
              description: "Auditoria técnica de SEO e GEO com correção pronta para cada problema.",
              publisher: { "@id": `${SITE_URL}/#org` },
              offers: [
                { "@type": "Offer", name: "Grátis", price: "0", priceCurrency: "BRL" },
                { "@type": "Offer", name: `${PLANS.pro.name} mensal`, price: PLANS.pro.priceBRL.toFixed(2), priceCurrency: "BRL" },
                { "@type": "Offer", name: `${PLANS.pro.name} anual`, price: PLANS.pro.annualPriceBRL.toFixed(2), priceCurrency: "BRL" },
                { "@type": "Offer", name: PLANS.agency.name, price: PLANS.agency.priceBRL.toFixed(2), priceCurrency: "BRL" },
              ],
            },
            {
              "@type": "FAQPage",
              mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
            },
          ],
        }}
      />
      <main id="conteudo" tabIndex={-1}>
        <section className="h-hero" id="analisar" aria-labelledby="h-title">
          <div className="wrap">
            <p className="eyebrow">Auditoria técnica de SEO e GEO</p>
            <h1 id="h-title">Descubra em segundos o que tira o seu site do Google e das respostas das IAs.</h1>
            <p className="h-sub">
              Cole o endereço. Verificamos title, meta description, H1 a H3, canonical, OpenGraph, robots.txt, sitemap,
              tempo de resposta e Schema JSON-LD, e dizemos o impacto de cada erro.
            </p>
            <HomeScanner />
          </div>
        </section>

        <section className="h-sec" aria-labelledby="h-what">
          <div className="wrap">
            <h2 id="h-what">O que a análise grátis verifica</h2>
            <div className="h-cols">
              <div className="h-card">
                <h3>Google e Bing</h3>
                <ul>
                  {SEARCH_CHECKS.map(([t, d]) => (
                    <li key={t}>
                      <b>{t}</b>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="h-card">
                <h3>IAs: ChatGPT, Perplexity e Gemini</h3>
                <ul>
                  {AI_CHECKS.map(([t, d]) => (
                    <li key={t}>
                      <b>{t}</b>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="h-sec alt" aria-labelledby="h-how">
          <div className="wrap">
            <h2 id="h-how">Do diagnóstico à correção</h2>
            <ol className="h-steps">
              <li>
                <span>1</span>
                <h3>Diagnóstico grátis</h3>
                <p>Em poucos segundos, sem cadastro: cada item com o que encontramos e o impacto na busca e nas IAs.</p>
              </li>
              <li>
                <span>2</span>
                <h3>Correção pronta</h3>
                <p>
                  Para cada erro, o código para colar e um prompt pronto para o Cursor, o Claude ou o ChatGPT. O mais
                  importante sai grátis.
                </p>
              </li>
              <li>
                <span>3</span>
                <h3>Monitoramento semanal</h3>
                <p>
                  No Pro, reauditamos o site toda semana e avisamos por e‑mail se uma atualização quebrar o SEO ou a
                  citação em IAs.
                </p>
              </li>
            </ol>
          </div>
        </section>

        <section className="h-sec" aria-labelledby="h-plans">
          <div className="wrap">
            <h2 id="h-plans">Planos</h2>
            <div className="h-plans">
              <div className="h-card">
                <h3>Grátis</h3>
                <p className="h-price">
                  <b>R$ 0</b>
                </p>
                <ul className="h-list">
                  <li>Análise rápida da página inicial</li>
                  <li>Checklist de SEO e GEO com o impacto de cada item</li>
                  <li>Prompt de correção do problema mais importante</li>
                </ul>
                <a className="btn btn-ghost" href="#analisar">
                  Analisar agora
                </a>
              </div>
              <div className="h-card best">
                <h3>{pro.name}</h3>
                <p className="h-price">
                  <b>{brl2(pro.annualPriceBRL / 12)}</b> <span>/mês no anual</span>
                </p>
                <p className="h-price-note">
                  {brl(pro.annualPriceBRL)} à vista por ano (2 meses grátis) ou {brl(pro.priceBRL)} no mensal
                </p>
                <ul className="h-list">
                  <li>Correção e prompt para Cursor e Claude em todos os problemas</li>
                  <li>Monitoramento semanal com alerta de quebra de SEO e de GEO</li>
                  <li>Auditoria de até {pro.limits.maxPagesPerAudit.toLocaleString("pt-BR")} páginas por site</li>
                  <li>
                    {pro.limits.maxSitesPerMonth} sites e {pro.limits.auditsPerMonth} auditorias por mês
                  </li>
                </ul>
                <Link className="btn btn-solid" href="/precos?ciclo=anual#planos">
                  Assinar o Pro
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="h-sec alt" aria-labelledby="h-faq">
          <div className="wrap h-faq">
            <h2 id="h-faq">Perguntas frequentes</h2>
            <dl>
              {FAQ.map((f) => (
                <div key={f.q}>
                  <dt>{f.q}</dt>
                  <dd>{f.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>
    </Shell>
  );
}
