import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import React from "react";

vi.mock("server-only", () => ({}));
// copy.tsx usa JSX clássico; o vitest não injeta o React sozinho
vi.stubGlobal("React", React);
import { GET as plansApi } from "@/app/api/plans/route";
import { formatBudget } from "@/lib/billing/format";
import { annualDiscount, maxAnnualDiscount } from "@/lib/billing/display-prices";
import { PAID_PLAN_IDS, PLANS, UNLIMITED_AUDITS, type PlanId } from "@/lib/billing/plans";
import { BOT_FACTS } from "@/content/bot";
import { getCopy } from "@/app/(pt)/precos/copy";

const PT = readFileSync("public/landing.html", "utf8");
const EN = readFileSync("public/landing-en.html", "utf8");
const IDS: PlanId[] = ["free", "starter", "pro", "agency"];

/** Trecho HTML do cartão de um plano na landing. */
function card(html: string, id: PlanId): string {
  const start = html.indexOf(`aria-labelledby="p-${id}"`);
  expect(start, id).toBeGreaterThan(-1);
  return html.slice(start, html.indexOf("</article>", start));
}
const fmt = (n: number, lang: "pt" | "en") => n.toLocaleString(lang === "en" ? "en-US" : "pt-BR");

describe("landings x PLANS: páginas, auditorias, sites", () => {
  for (const lang of ["pt", "en"] as const) {
    const html = lang === "pt" ? PT : EN;
    for (const id of IDS) {
      const l = PLANS[id].limits;
      it(`${lang}: cartão ${id} usa os limites da configuração`, () => {
        const c = card(html, id);
        const pages = lang === "pt" ? new RegExp(`Até ${fmt(l.maxPagesPerAudit, lang)} páginas por auditoria`) : new RegExp(`Up to ${fmt(l.maxPagesPerAudit, lang)} pages per audit`);
        // Pro e Agência listam as páginas; Grátis e Starter também
        expect(c).toMatch(pages);
        const unlimited = l.auditsPerMonth >= UNLIMITED_AUDITS;
        const audits = unlimited ? (lang === "pt" ? "Ilimitadas" : "Unlimited") : lang === "pt" ? `${fmt(l.auditsPerMonth, lang)} por mês` : `${fmt(l.auditsPerMonth, lang)} a month`;
        expect(c).toContain(`<strong>${audits}</strong>`);
        const sites = l.maxSitesPerMonth === 1 ? "1 site" : `${l.maxSitesPerMonth} sites`;
        expect(c).toContain(lang === "pt" ? `em ${l.maxSitesPerMonth === 1 ? "1 site" : `até ${sites}`}` : `on ${l.maxSitesPerMonth === 1 ? "1 site" : `up to ${l.maxSitesPerMonth} sites`}`.replace("on up to", "across up to"));
      });
    }
  }

  it("o texto 'até N páginas' da busca sem cadastro bate com o plano Grátis", () => {
    const n = PLANS.free.limits.maxPagesPerAudit;
    expect(PT).toContain(`até ${n} páginas ·`);
    expect(EN).toContain(`up to ${n} pages ·`);
    expect(PT).toContain(`análise de até ${n} páginas`);
    expect(EN).toContain(`a check of up to ${n} pages`);
    expect(PT).toContain(`${PLANS.free.limits.auditsPerMonth} auditorias por mês em ${PLANS.free.limits.maxSitesPerMonth} site`);
    expect(EN).toContain(`${PLANS.free.limits.auditsPerMonth} audits a month on ${PLANS.free.limits.maxSitesPerMonth} site`);
  });

  it("reauditoria semanal: a landing lista só nos planos que têm", () => {
    for (const [id, html, text] of [["starter", PT, "Reauditoria semanal"], ["starter", EN, "Weekly re-audit"], ["pro", PT, "Reauditoria semanal"], ["pro", EN, "Weekly re-audit"]] as const) {
      expect(card(html, id).includes(text), `${id} ${text}`).toBe(PLANS[id].limits.weeklyReaudit);
    }
    expect(card(PT, "free").includes("Não incluso: </span>Reauditoria semanal")).toBe(!PLANS.free.limits.weeklyReaudit);
    expect(card(EN, "free").includes("Not included: </span>Weekly re-audit")).toBe(!PLANS.free.limits.weeklyReaudit);
  });

  it("'em breve' no Agência só quando o recurso é prometido e não existe", () => {
    const soon = PLANS.agency.comingSoon.whiteLabel;
    expect(card(PT, "agency").includes('class="soon"')).toBe(soon);
    expect(card(EN, "agency").includes('class="soon"')).toBe(soon);
    if (soon) expect(PLANS.agency.limits.whiteLabel).toBe(false);
  });
});

describe("desconto anual", () => {
  it("o 'até X%' do seletor da landing é o maior desconto dos planos", () => {
    expect(PT).toContain(`até ${maxAnnualDiscount(PAID_PLAN_IDS, "pt")}% a menos`);
    expect(EN).toContain(`up to ${maxAnnualDiscount(PAID_PLAN_IDS, "en")}% off`);
  });
  it("cada plano mostra o seu desconto na landing", () => {
    for (const id of PAID_PLAN_IDS) {
      expect(PT).toMatch(new RegExp(`${id}: \\{ month: .*?year: \\[.*?${annualDiscount(id, "pt")}% a menos que o mensal`));
      expect(EN).toMatch(new RegExp(`${id}: \\{ month: .*?year: \\[.*?${annualDiscount(id, "en")}% less than monthly`));
    }
  });
  it("a página de planos mostra o desconto de cada plano e o total do ano", () => {
    for (const lang of ["pt", "en"] as const) {
      const t = getCopy(lang);
      expect(t.price.yearly(100, 42)).toContain("42%");
      expect(t.price.yearly(100, 42)).toContain("100");
    }
  });
});

describe("tempo de rastreamento", () => {
  it("formata igual em todo lugar", () => {
    expect(formatBudget(PLANS.agency.limits.crawl.budgetMs)).toBe("4 min 30 s");
    expect(formatBudget(PLANS.starter.limits.crawl.budgetMs)).toBe("2 min");
    expect(formatBudget(PLANS.free.limits.crawl.budgetMs)).toBe("45 s");
  });
  it("tabela de planos, /bot e API partem do mesmo número", async () => {
    const t = getCopy("pt");
    const row = t.compare.rows.find((r) => r.label === "Tempo de rastreamento")!;
    expect(row.values[3]).toBe(`até ${formatBudget(PLANS.agency.limits.crawl.budgetMs)}`);
    expect(BOT_FACTS.maxBudgetMs).toBe(PLANS.agency.limits.crawl.budgetMs);
    expect(BOT_FACTS.freePages).toBe(PLANS.free.limits.maxPagesPerAudit);
    const api = await plansApi().json();
    expect(api.plans.find((p: { id: string }) => p.id === "agency").limits.crawl.budgetMs).toBe(270_000);
  });
});

describe("reauditoria semanal e white-label", () => {
  it("a tabela de planos lê weeklyReaudit da configuração", () => {
    for (const lang of ["pt", "en"] as const) {
      const row = getCopy(lang).compare.rows.find((r) => /semanal|Weekly/.test(r.label))!;
      expect(row.values).toEqual(IDS.map((id) => PLANS[id].limits.weeklyReaudit));
    }
  });
  it("Starter tem reauditoria semanal de verdade (cron aceita qualquer plano pago com a opção ligada)", () => {
    expect(PLANS.starter.limits.weeklyReaudit).toBe(true);
    const src = readFileSync("src/lib/history/reaudit.ts", "utf8");
    expect(src).toContain("limits.weeklyReaudit");
  });
  it("white-label: só o Agência tem, nada fica como 'em breve' e o painel gera o relatório", async () => {
    const api = await plansApi().json();
    for (const p of api.plans) {
      expect(p.limits.whiteLabel).toBe(p.id === "agency");
      expect(p.comingSoon.whiteLabel).toBe(false);
    }
    expect(readFileSync("src/components/dashboard/SiteView.tsx", "utf8")).toContain("limits.whiteLabel && <BrandPrint");
  });
});

describe("pagamento: inglês = Stripe/USD, português = Kiwify/BRL", () => {
  const files = [
    "public/landing-en.html",
    "src/app/(en)/en/terms/page.tsx",
    "src/app/(en)/en/privacy/page.tsx",
    "src/app/(en)/en/pricing/page.tsx",
    "src/app/(en)/en/audit/layout.tsx",
  ];
  it("nenhuma superfície em inglês cita Kiwify, reais ou Pix como forma de pagar (exceto a nota sobre o Brasil nos termos)", () => {
    for (const f of files) {
      const text = readFileSync(f, "utf8").replace("(Customers in Brazil pay in reais through Kiwify on the Portuguese site, under the terms published there.)", "");
      expect(text, f).not.toMatch(/kiwify/i);
      expect(text, f).not.toMatch(/R\$\s?\d/);
      expect(text, f).not.toMatch(/priceCurrency["']?:\s*["']BRL/);
    }
  });
  it("a página de planos em inglês fala de Stripe e dólar", () => {
    const t = getCopy("en");
    const all = JSON.stringify([t.currency, t.faq, t.checkout]);
    expect(all).toMatch(/Stripe/);
    expect(all).toMatch(/USD|dollars/);
    expect(all).not.toMatch(/Kiwify|reais/i);
  });
  it("termos e privacidade em inglês citam Stripe, USD e o portal de cancelamento", () => {
    const terms = readFileSync("src/app/(en)/en/terms/page.tsx", "utf8");
    const privacy = readFileSync("src/app/(en)/en/privacy/page.tsx", "utf8");
    expect(terms).toMatch(/Stripe/);
    expect(terms).toMatch(/US dollars \(USD\)/);
    expect(terms).toMatch(/customer portal/);
    expect(privacy).toMatch(/Stripe/);
  });
  it("português segue na Kiwify em reais", async () => {
    expect(PT).toMatch(/Kiwify/);
    expect(readFileSync("src/app/(pt)/termos/page.tsx", "utf8")).toMatch(/Kiwify/);
    expect((await plansApi().json()).provider).toBe("kiwify");
  });
});

describe("guia de GEO", () => {
  it("separa robôs de busca de robôs de treino e trata o llms.txt como opcional", async () => {
    const { GUIAS } = await import("@/content/guias");
    const { GUIDES_EN } = await import("@/content/guides-en");
    for (const body of [GUIAS.find((g) => g.slug === "como-aparecer-no-chatgpt")!.body, GUIDES_EN.find((g) => g.ptSlug === "como-aparecer-no-chatgpt")!.body]) {
      for (const bot of ["OAI-SearchBot", "ChatGPT-User", "GPTBot", "Claude-SearchBot", "Claude-User", "ClaudeBot", "Googlebot", "Google-Extended", "PerplexityBot", "Perplexity-User"]) {
        expect(body, bot).toContain(bot);
      }
      expect(body).toMatch(/não é um robô|is not a crawler/);
      expect(body).toMatch(/llms\.txt( file)? \((opcional|optional)\)/);
    }
  });
});
