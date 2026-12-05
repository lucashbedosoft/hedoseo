import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LeadSummary } from "@/lib/leads";

vi.mock("server-only", () => ({}));

/** hedoseo_leads falso: entende só as três consultas de saveLead. */
type Row = { id: number; email: string; summary: unknown; emailedAt: number | null };
let rows: Row[] = [];
const sent: string[] = [];

function fakeSql(strings: TemplateStringsArray, ...values: unknown[]) {
  const text = strings.join("?");
  if (text.includes("select 1 from hedoseo_leads")) {
    const [email, summary] = values;
    const dayAgo = Date.now() - 86_400_000;
    const hit = rows.some(
      (r) =>
        r.emailedAt !== null &&
        ((r.email === email && r.emailedAt > dayAgo) || (summary !== null && JSON.stringify(r.summary) === JSON.stringify(summary))),
    );
    return Promise.resolve(hit ? [{ "?column?": 1 }] : []);
  }
  if (text.includes("insert into hedoseo_leads")) {
    const row = { id: rows.length + 1, email: values[0] as string, summary: values[4], emailedAt: null };
    rows.push(row);
    return Promise.resolve([{ id: row.id }]);
  }
  if (text.includes("set emailed_at")) {
    rows.find((r) => r.id === values[0])!.emailedAt = Date.now();
    return Promise.resolve([]);
  }
  throw new Error(`consulta inesperada: ${text}`);
}
fakeSql.json = (v: unknown) => v;

vi.mock("@/lib/metrics/sql", () => ({ metricsSql: () => fakeSql }));
vi.mock("@/lib/email", () => ({
  sendEmail: async ({ to }: { to: string }) => {
    sent.push(to);
    return true;
  },
}));

const { saveLead } = await import("@/lib/leads-store");

const summary: LeadSummary = {
  url: "https://exemplo.com.br/",
  score: 70,
  lang: "pt",
  totals: { issues: 1, critical: 1, warning: 0, notice: 0 },
  issues: [{ severity: "critical", title: "Sem título" }],
  at: 1_800_000_000_000,
};

describe("saveLead", () => {
  beforeEach(() => {
    rows = [];
    sent.length = 0;
  });

  it("um resumo assinado (leadToken) manda e-mail uma vez só, para um endereço", async () => {
    expect(await saveLead({ email: "a@x.com", url: null, lang: "pt", summary })).toEqual({ saved: true, emailed: true });
    expect(await saveLead({ email: "b@x.com", url: null, lang: "pt", summary })).toEqual({ saved: true, emailed: false });
    expect(sent).toEqual(["a@x.com"]);
  });

  it("outro resumo para o mesmo endereço no mesmo dia também não manda", async () => {
    await saveLead({ email: "a@x.com", url: null, lang: "pt", summary });
    expect((await saveLead({ email: "a@x.com", url: null, lang: "pt", summary: { ...summary, at: summary.at + 1 } })).emailed).toBe(false);
    expect((await saveLead({ email: "c@x.com", url: null, lang: "pt", summary: { ...summary, at: summary.at + 2 } })).emailed).toBe(true);
  });
});
