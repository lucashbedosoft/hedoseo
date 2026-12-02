/**
 * "Fix it for me" in English: howTo, item labels and AI prompts must come out with no
 * Portuguese when the report language is "en". Text quoted from the crawled site (its titles,
 * brand, URLs, current code) is Portuguese in the fixtures, so it is stripped before checking.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildReport, runChecks } from "@/lib/audit";
import { ALL_CHECKS } from "@/lib/checks";
import { crawlSite } from "@/lib/crawler/crawler";
import { parsePageSpeed } from "@/lib/crawler/pagespeed";
import { siteName } from "@/lib/fixes/text";
import type { AuditReport, Issue } from "@/lib/report-types";
import { startFixtureServer } from "./fixture-server";
import { startFixtureV2 } from "./fixture-v2";

const PORTUGUESE = /[ãõçáéíóúâêôà]|\b(página|páginas|não|você|seu|sua|para|com|uma|cole|abra)\b/i;

/** Lighthouse sample, so the PageSpeed-based fixes are generated too. */
const PAGESPEED_SAMPLE = {
  loadingExperience: { metrics: { LARGEST_CONTENTFUL_PAINT_MS: { percentile: 4600, category: "SLOW" } } },
  lighthouseResult: {
    categories: { performance: { score: 0.41 }, accessibility: { score: 0.82 }, seo: { score: 0.92 } },
    audits: {
      "unused-javascript": { title: "x", score: 0.3, scoreDisplayMode: "metricSavings", details: { overallSavingsBytes: 430000, items: [{ url: "https://site/app.js" }] } },
      "color-contrast": { title: "y", score: 0, scoreDisplayMode: "binary", details: { items: [{ node: { snippet: "<p class=claro>" } }] } },
    },
  },
};

/** Removes everything that legitimately quotes the crawled site or the (separately translated) issue text. */
function ownText(text: string, issue: Issue, quoted: string[]): string {
  let out = text;
  // issue title/description/recommendation are translated elsewhere, and every snippet is site content
  for (const q of [issue.title, issue.description, issue.recommendation, ...quoted].filter(Boolean).sort((a, b) => b.length - a.length)) {
    out = out.split(q).join(" ");
  }
  return out
    .split("\n")
    .filter((line) => !line.startsWith("     ")) // indented "Today"/"Should be" blocks in prompts
    .join("\n")
    .replace(/"[^"\n]*"/g, " ") // quoted site text, e.g. Link "Sobre"
    .replace(/<[^>\n]*>/g, " ") // tags with site attributes
    .replace(/\b(?:https?:\/\/|view-source:)\S+/g, " ")
    .replace(/\b[\w.-]+\.(?:com|org|net|dev|app|io|br|txt|xml|html|php|json)\b\S*/gi, " ")
    .replace(/(?:^|\s)\/\S*/g, " "); // paths like /sobre
}

function portugueseIn(text: string): string | null {
  return text.match(PORTUGUESE)?.[0] ?? null;
}

describe.each([
  ["fixture v1", startFixtureServer, false],
  ["fixture v2 + PageSpeed", startFixtureV2, true],
] as const)("English fixes (%s)", (_name, start, withPageSpeed) => {
  let server: Awaited<ReturnType<typeof start>>;
  let report: AuditReport;
  let brand: string;

  beforeAll(async () => {
    server = await start();
    const crawled = await crawlSite(server.base, { allowPrivateHosts: true, timeoutMs: 3000 });
    const crawl = withPageSpeed ? { ...crawled, pageSpeed: parsePageSpeed(PAGESPEED_SAMPLE, `${server.base}/`) } : crawled;
    brand = siteName(crawl);
    report = buildReport(crawl, await runChecks(crawl, ALL_CHECKS, "en"), {}, "en");
  });
  afterAll(() => server.close());

  const fixed = () => report.issues.filter((i) => i.fix);

  it("generates fixes", () => {
    expect(fixed().length).toBeGreaterThan(5);
  });

  it("howTo and item labels have no Portuguese", () => {
    const found: string[] = [];
    for (const issue of fixed()) {
      const fix = issue.fix!;
      const quoted = [brand, ...fix.items.map((i) => i.code)];
      for (const [where, text] of [["howTo", fix.howTo], ...fix.items.map((i) => ["label", i.label] as const)] as const) {
        const hit = portugueseIn(ownText(text, issue, quoted));
        if (hit) found.push(`${issue.id} ${where}: "${hit}" in ${text}`);
      }
    }
    expect(found).toEqual([]);
  });

  it("AI prompts (template text and labels) have no Portuguese", () => {
    const found: string[] = [];
    for (const issue of fixed()) {
      const fix = issue.fix!;
      const quoted = [brand, ...fix.items.map((i) => i.code), ...fix.items.map((i) => i.label)];
      for (const p of fix.prompts) {
        const hitLabel = portugueseIn(p.label);
        if (hitLabel) found.push(`${issue.id} ${p.target} label: "${hitLabel}"`);
        const hit = portugueseIn(ownText(p.prompt, issue, quoted));
        if (hit) found.push(`${issue.id} ${p.target}: "${hit}"`);
      }
    }
    expect(found).toEqual([]);
  });

  it("prompts start with English instructions", () => {
    const prompts = fixed().flatMap((i) => i.fix!.prompts);
    const code = prompts.find((p) => p.target === "code-editor")!;
    expect(code.prompt.startsWith("You are a senior")).toBe(true);
    expect(code.label).toMatch(/^AI code editor/);
    expect(prompts.find((p) => p.target === "chat")!.prompt.startsWith("I own the website")).toBe(true);
    expect(code.prompt).toContain("Should be:");
    const server = prompts.find((p) => p.target === "server");
    if (server) {
      expect(server.prompt).toContain("Netlify");
      expect(server.prompt).not.toMatch(/Locaweb|KingHost/);
    }
  });
});
