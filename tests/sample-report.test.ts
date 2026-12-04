import { describe, expect, it } from "vitest";
import { buildSampleReport, SAMPLE_SCANNED_AT } from "@/lib/sample-report";

const PT_WORDS = /\b(não|página|páginas|título|descrição|robôs|arquivo)\b/i;

describe("relatório de exemplo (motor de verdade)", () => {
  it("em português: nota, áreas, problemas e GEO atuais", async () => {
    const r = await buildSampleReport("pt");
    expect(r.lang).toBe("pt");
    expect(r.scannedAt).toBe(SAMPLE_SCANNED_AT);
    expect(r.score).toBeGreaterThan(0);
    expect(r.score).toBeLessThan(100);
    expect(r.issues.length).toBeGreaterThanOrEqual(5);
    expect(r.geo?.items.map((i) => i.id)).toEqual(["robots-ai-search", "json-ld", "js-content", "robots-ai-training", "llms-txt"]);
  });

  it("no plano Grátis: exatamente o que o corte libera, o resto vem trancado", async () => {
    const r = await buildSampleReport("pt");
    const withFix = r.issues.filter((i) => i.fix);
    expect(withFix.length).toBeGreaterThan(0);
    const unlocked = withFix.filter((i) => !i.fix!.locked);
    expect(unlocked.length).toBeLessThanOrEqual(1);
    for (const i of unlocked) expect(i.fix!.items.length).toBeGreaterThan(0);
    for (const i of withFix.filter((x) => x.fix!.locked)) expect(i.fix!.items).toHaveLength(0);
  });

  it("em inglês: relatório em inglês, sem texto em português", async () => {
    const r = await buildSampleReport("en");
    expect(r.lang).toBe("en");
    expect(r.url).toBe("https://examplestore.com/");
    for (const i of r.issues) expect(`${i.title} ${i.recommendation}`).not.toMatch(PT_WORDS);
    expect(r.geo?.items.every((i) => !PT_WORDS.test(i.label))).toBe(true);
  });

  it("é determinístico: duas execuções dão o mesmo relatório", async () => {
    expect(await buildSampleReport("en")).toEqual(await buildSampleReport("en"));
  });
});
