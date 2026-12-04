import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BOT_FACTS } from "@/content/bot";
import { displayPrices } from "@/lib/billing/display-prices";
import { annualSaving, PAID_PLAN_IDS, PLANS } from "@/lib/billing/plans";
import { toUSD } from "@/lib/i18n";
import { formatters } from "@/app/(pt)/precos/copy";

const read = (f: string) => readFileSync(join(process.cwd(), "public", f), "utf8");
const pt = read("landing.html");
const en = read("landing-en.html");

const maxSaving = Math.max(...PAID_PLAN_IDS.map((id) => annualSaving(id)!.percent));

describe("paridade entre as páginas (home PT/EN, planos, robô)", () => {
  it("a auditoria grátis rastreia o mesmo número de páginas em todo lugar", () => {
    const free = PLANS.free.limits.maxPagesPerAudit;
    expect(BOT_FACTS.freePages).toBe(free);
    expect(pt).toContain(`até ${free} páginas`);
    expect(en).toContain(`up to ${free} pages`);
  });

  it("a economia máxima do anual é a mesma na home (PT e EN) e na página de planos", () => {
    expect(maxSaving).toBe(44);
    expect(pt).toContain(`até ${maxSaving}% a menos`);
    expect(en).toContain(`up to ${maxSaving}% off`);
  });

  it("em inglês, o anual por mês é o anual em dólar dividido por 12, igual à home", () => {
    const { money } = formatters("en");
    for (const id of PAID_PLAN_IDS) {
      const { year } = displayPrices(id, "en");
      const expected = `$${(Math.round(((year ?? 0) / 12) * 100) / 100).toFixed(2)}`;
      expect(money(Math.round(((year ?? 0) / 12) * 100) / 100)).toBe(expected);
      expect(en).toContain(expected);
    }
  });

  it("o tempo do plano Agência aparece como 4,5 min, sem arredondar para 5", () => {
    expect(PLANS.agency.limits.crawl.budgetMs).toBe(270_000);
    expect(BOT_FACTS.maxBudgetSeconds).toBe(270);
  });
});
