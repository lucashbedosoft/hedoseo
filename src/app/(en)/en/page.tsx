import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/hedo/chrome";
import { HomeScanner } from "@/components/home/HomeScanner";
import { Shell } from "@/components/site/Shell";
import { PLANS } from "@/lib/billing/plans";
import { languageAlternatesEn } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import "@/components/home/home.css";

const TITLE = "Free SEO and GEO audit in seconds | Hedoseo";
const DESCRIPTION =
  "Paste your URL and see in seconds what keeps you off Google and out of ChatGPT, Perplexity and Gemini answers. Free, no signup.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/en", languages: languageAlternatesEn("/en") },
  openGraph: { url: "/en", title: TITLE, description: DESCRIPTION, locale: "en_US" },
  twitter: { title: TITLE, description: DESCRIPTION },
};

const SEARCH_CHECKS = [
  ["Title and meta description", "Present, and the right length for search results"],
  ["H1 to H3 hierarchy", "One clear H1 and subheadings that don't skip levels"],
  ["Canonical and noindex", "The right version of the page open to Google"],
  ["OpenGraph", "Image and text when the link is shared"],
  ["robots.txt and sitemap.xml", "What crawlers can read and where your pages are"],
  ["Response time and HTTPS", "A fast server and a secure connection"],
];
const AI_CHECKS = [
  ["JSON-LD schema", "Organization, WebSite and other types that identify your brand"],
  ["AI crawlers in robots.txt", "GPTBot, PerplexityBot, ClaudeBot and Google-Extended"],
  ["Content without JavaScript", "What AI crawlers, which don't run JS, can actually read"],
  ["llms.txt and snippets", "A site guide for AI and permission to quote your text"],
];

const FAQ = [
  {
    q: "Is the free audit real, or just a sample?",
    a: "It's real. Our server opens your home page, reads robots.txt and sitemap.xml, measures response time and checks every item on the list. We don't use estimates or AI to make up results.",
  },
  {
    q: "What is GEO?",
    a: "Generative Engine Optimization: getting your site ready to be read and cited by AI such as ChatGPT, Perplexity and Gemini. Structured data (JSON-LD), a robots.txt that lets AI crawlers in, and content that reads without JavaScript are the foundation.",
  },
  {
    q: "Do I need to install anything or give you access?",
    a: "No. The audit only reads what any visitor can see. Nothing on your site is changed.",
  },
  {
    q: "How are prices charged outside Brazil?",
    a: "Plans are priced in Brazilian reais (BRL) and charged by card through Mercado Pago. Your bank converts the amount to your currency at its own rate.",
  },
];

const money = (n: number, digits = 0) =>
  n.toLocaleString("en-US", { style: "currency", currency: "BRL", minimumFractionDigits: digits, maximumFractionDigits: digits });

export default function HomeEn() {
  const pro = PLANS.pro;
  return (
    <Shell className="home" lang="en" altHref="/">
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
              "@id": `${SITE_URL}/en#site`,
              name: "Hedoseo",
              url: `${SITE_URL}/en`,
              inLanguage: "en",
              publisher: { "@id": `${SITE_URL}/#org` },
              description: DESCRIPTION,
            },
            {
              "@type": "SoftwareApplication",
              "@id": `${SITE_URL}/en#app`,
              name: "Hedoseo",
              url: `${SITE_URL}/en`,
              applicationCategory: "BusinessApplication",
              applicationSubCategory: "SEO tool",
              operatingSystem: "Web",
              inLanguage: "en",
              description: "Technical SEO and GEO audit with a ready-made fix for every issue.",
              publisher: { "@id": `${SITE_URL}/#org` },
              offers: [
                { "@type": "Offer", name: "Free", price: "0", priceCurrency: "BRL" },
                { "@type": "Offer", name: `${pro.name} monthly`, price: pro.priceBRL.toFixed(2), priceCurrency: "BRL" },
                { "@type": "Offer", name: `${pro.name} annual`, price: pro.annualPriceBRL.toFixed(2), priceCurrency: "BRL" },
                { "@type": "Offer", name: "Agency", price: PLANS.agency.priceBRL.toFixed(2), priceCurrency: "BRL" },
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
        <section className="h-hero" id="analyze" aria-labelledby="h-title">
          <div className="wrap">
            <p className="eyebrow">Technical SEO and GEO audit</p>
            <h1 id="h-title">Find out in seconds what keeps your site off Google and out of AI answers.</h1>
            <p className="h-sub">
              Paste your address. We check title, meta description, H1 to H3, canonical, OpenGraph, robots.txt, sitemap,
              response time and JSON-LD schema, and tell you the impact of each issue.
            </p>
            <HomeScanner lang="en" />
          </div>
        </section>

        <section className="h-sec" aria-labelledby="h-what">
          <div className="wrap">
            <h2 id="h-what">What the free audit checks</h2>
            <div className="h-cols">
              <div className="h-card">
                <h3>Google and Bing</h3>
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
                <h3>AI: ChatGPT, Perplexity and Gemini</h3>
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
            <h2 id="h-how">From diagnosis to fix</h2>
            <ol className="h-steps">
              <li>
                <span>1</span>
                <h3>Free diagnosis</h3>
                <p>In a few seconds, no signup: every item with what we found and its impact on search and AI.</p>
              </li>
              <li>
                <span>2</span>
                <h3>Ready-made fix</h3>
                <p>For every issue, the code to paste and a prompt ready for Cursor, Claude or ChatGPT. The most important one is free.</p>
              </li>
              <li>
                <span>3</span>
                <h3>Weekly monitoring</h3>
                <p>On Pro, we re-audit your site every week and email you if an update breaks your SEO or your AI citations.</p>
              </li>
            </ol>
          </div>
        </section>

        <section className="h-sec" aria-labelledby="h-plans">
          <div className="wrap">
            <h2 id="h-plans">Plans</h2>
            <div className="h-plans">
              <div className="h-card">
                <h3>Free</h3>
                <p className="h-price">
                  <b>{money(0)}</b>
                </p>
                <ul className="h-list">
                  <li>Quick audit of your home page</li>
                  <li>SEO and GEO checklist with the impact of each item</li>
                  <li>Fix prompt for the most important issue</li>
                </ul>
                <a className="btn btn-ghost" href="#analyze">
                  Audit now
                </a>
              </div>
              <div className="h-card best">
                <h3>{pro.name}</h3>
                <p className="h-price">
                  <b>{money(pro.annualPriceBRL / 12, 2)}</b> <span>/mo billed annually</span>
                </p>
                <p className="h-price-note">
                  {money(pro.annualPriceBRL)} upfront per year (2 months free) or {money(pro.priceBRL)} monthly. Charged in BRL.
                </p>
                <ul className="h-list">
                  <li>Fix and Cursor/Claude prompt for every issue</li>
                  <li>Weekly monitoring with alerts when SEO or GEO breaks</li>
                  <li>Audits of up to {pro.limits.maxPagesPerAudit.toLocaleString("en-US")} pages per site</li>
                  <li>
                    {pro.limits.maxSitesPerMonth} sites and {pro.limits.auditsPerMonth} audits per month
                  </li>
                </ul>
                <Link className="btn btn-solid" href="/en/pricing?cycle=annual#plans">
                  Get Pro
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="h-sec alt" aria-labelledby="h-faq">
          <div className="wrap h-faq">
            <h2 id="h-faq">Frequently asked questions</h2>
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
