import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runChecks } from "@/lib/audit";
import { ALL_CHECKS } from "@/lib/checks";
import { CHECK_EN } from "@/lib/checks/en";
import { crawlSite } from "@/lib/crawler/crawler";
import { parsePageSpeed } from "@/lib/crawler/pagespeed";
import type { CrawlResult } from "@/lib/crawler/types";
import type { Issue } from "@/lib/report-types";
import { startFixtureServer } from "./fixture-server";
import { startFixtureV2 } from "./fixture-v2";

const PT = /[ãõçáéíóúâêôà]|\b(página|páginas|não|seu|sua|com|para|uma|sem)\b/i;

/**
 * Tira o que não é texto nosso: URLs, nomes com ponto (robots.txt, search.google.com/...),
 * valores entre aspas e tags HTML (podem citar conteúdo do site, que no fixture é em português).
 */
const ownText = (s: string) =>
  s
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\S*\w\.\w\S*/g, " ")
    .replace(/"[^"]*"/g, " ")
    .replace(/<[^>]*>/g, " ");

const looksPortuguese = (s: string) => PT.test(ownText(s));

function portugueseFields(issues: Issue[]) {
  return issues.flatMap((i) =>
    (["title", "description", "recommendation"] as const).filter((f) => looksPortuguese(i[f])).map((f) => `${i.id}.${f}: ${i[f]}`),
  );
}

describe("checks em inglês: textos fixos", () => {
  it("todo check tem título, descrição e recomendação em inglês", () => {
    const missing = ALL_CHECKS.filter((c) => {
      const en = CHECK_EN[c.id];
      return !en || !en.title.trim() || !en.description.trim() || !en.recommendation.trim();
    }).map((c) => c.id);
    expect(missing).toEqual([]);
  });

  it("não sobrou português nos textos em inglês", () => {
    const bad = Object.entries(CHECK_EN).flatMap(([id, t]) =>
      (["title", "description", "recommendation"] as const).filter((f) => looksPortuguese(t[f])).map((f) => `${id}.${f}: ${t[f]}`),
    );
    expect(bad).toEqual([]);
  });

  it("o inglês difere do português (não é cópia esquecida)", () => {
    const same = ALL_CHECKS.filter((c) => CHECK_EN[c.id]?.title === c.title).map((c) => c.id);
    expect(same).toEqual([]);
  });
});

describe("auditoria em inglês nos sites de exemplo", () => {
  let v1: Awaited<ReturnType<typeof startFixtureServer>>;
  let v2: Awaited<ReturnType<typeof startFixtureV2>>;
  let crawl1: CrawlResult;
  let crawl2: CrawlResult;

  beforeAll(async () => {
    [v1, v2] = await Promise.all([startFixtureServer(), startFixtureV2()]);
    [crawl1, crawl2] = await Promise.all([
      crawlSite(v1.base, { allowPrivateHosts: true, timeoutMs: 3000 }),
      crawlSite(v2.base, { allowPrivateHosts: true, timeoutMs: 3000 }),
    ]);
  });
  afterAll(() => {
    v1?.close();
    v2?.close();
  });

  it("site 1: nenhum título, descrição ou recomendação em português", async () => {
    const issues = await runChecks(crawl1, ALL_CHECKS, "en");
    expect(issues.length).toBeGreaterThan(5);
    expect(portugueseFields(issues)).toEqual([]);
  });

  it("site 2 (com PageSpeed): nenhum texto em português, inclusive nas descrições dinâmicas", async () => {
    const sample = {
      loadingExperience: {
        metrics: {
          LARGEST_CONTENTFUL_PAINT_MS: { percentile: 4600, category: "SLOW" },
          INTERACTION_TO_NEXT_PAINT: { percentile: 150, category: "FAST" },
          CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 18, category: "AVERAGE" },
        },
      },
      lighthouseResult: {
        categories: { performance: { score: 0.41 }, accessibility: { score: 0.82 }, seo: { score: 0.92 } },
        audits: {
          "unused-javascript": { title: "x", score: 0.3, scoreDisplayMode: "metricSavings", displayValue: "Economia de 420 KiB", details: { overallSavingsBytes: 430000, items: [{ url: "https://site/app.js" }] } },
          "color-contrast": { title: "y", score: 0, scoreDisplayMode: "binary", details: { items: [{ node: { snippet: "<p class=claro>" } }] } },
        },
      },
    };
    const withPs = { ...crawl2, pageSpeed: parsePageSpeed(sample, `${v2.base}/`) };
    const issues = await runChecks(withPs, ALL_CHECKS, "en");
    const byId = (id: string) => issues.find((i) => i.id === id);
    expect(issues.length).toBeGreaterThan(30);
    expect(portugueseFields(issues)).toEqual([]);

    // descrições dinâmicas saem em inglês
    expect(byId("cwv-lcp")?.description).toMatch(/^Real Chrome users \(mobile\): 4\.6 s, poor\. LCP measures/);
    expect(byId("cwv-cls")?.description).toContain("0.18, needs improvement");
    expect(byId("cwv-failing")?.description).toContain("poor on: LCP");
    expect(byId("lab-performance-low")?.description).toContain("41/100");
    expect(byId("lh-a11y-score")?.description).toMatch(/Score: 82\/100\.$/);
    expect(byId("lh-unused-javascript")?.description).toContain("Google's measurement: Est. savings of 420 KiB. Examples: https://site/app.js");
    expect(byId("img-broken")?.description).toMatch(/^Images that responded with an error\. Examples: /);
    expect(byId("deprecated-html")?.description).toContain("Obsolete tags found: <font>");

    // e o português continua igual
    const pt = await runChecks(withPs, ALL_CHECKS, "pt");
    const ptById = (id: string) => pt.find((i) => i.id === id);
    expect(ptById("cwv-lcp")?.description).toMatch(/^Usuários reais no Chrome \(celular\): 4,6 s, ruim\./);
    expect(ptById("lh-unused-javascript")?.description).toContain("Medição do Google: Economia de 420 KiB. Exemplos: https://site/app.js");
    expect(pt.map((i) => i.id)).toEqual(issues.map((i) => i.id));
  });
});
