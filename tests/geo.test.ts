import { describe, expect, it } from "vitest";
import { parseRobots } from "@/lib/crawler/robots";
import type { CrawlResult } from "@/lib/crawler/types";
import { buildGeo } from "@/lib/geo";

const origin = "https://ex.com";

type FakePage = {
  depth: number;
  jsonLd: { valid: boolean; types: string[] }[];
  jsShell?: boolean;
  jsFramework?: string;
  headings?: { level: number; text: string }[];
};

function crawl(opts: { robots?: string | null; llms?: { status: number; body?: string }; pages?: FakePage[] }): CrawlResult {
  const robots =
    opts.robots == null
      ? parseRobots(`${origin}/robots.txt`, 404, "", "Hedoseo-Bot")
      : parseRobots(`${origin}/robots.txt`, 200, opts.robots, "Hedoseo-Bot");
  return {
    origin,
    startUrl: `${origin}/`,
    robots,
    probes: opts.llms && { llmsTxt: { url: `${origin}/llms.txt`, finalUrl: `${origin}/llms.txt`, redirects: 0, ...opts.llms } },
    pages: (opts.pages ?? []).map((p, i) => ({
      url: `${origin}/${i || ""}`,
      depth: p.depth,
      isHtml: true,
      fetch: { status: 200 },
      jsonLd: p.jsonLd.map((j) => ({ raw: "", ...j })),
      headings: p.headings ?? [{ level: 1, text: "Título" }],
      jsShell: p.jsShell ?? false,
      jsFramework: p.jsFramework ?? null,
    })),
  } as unknown as CrawlResult;
}

const item = (c: CrawlResult, id: string) => buildGeo(c).items.find((i) => i.id === id)!;
const orgHome: FakePage = { depth: 0, jsonLd: [{ valid: true, types: ["Organization"] }] };

describe("GEO: acesso técnico das IAs", () => {
  it("site pronto: robôs de busca liberados, dados estruturados com Organization e conteúdo no HTML", () => {
    const geo = buildGeo(
      crawl({
        robots: "User-agent: *\nDisallow: /admin/\n",
        llms: { status: 200, body: "# Loja\n\n> resumo\n\n- [Início](https://ex.com/)" },
        pages: [orgHome],
      }),
    );
    expect(geo.items.map((i) => i.id)).toEqual(["robots-ai-search", "json-ld", "js-content", "robots-ai-training", "llms-txt"]);
    expect(geo.items.every((i) => i.status === "pass")).toBe(true);
    // os dois opcionais aparecem, mas não entram no "x de y"
    expect(geo).toMatchObject({ score: 100, passed: 3, total: 3 });
  });

  it("llms.txt é opcional: ausente ou fora do formato fica parcial e não muda o resumo", () => {
    const base = { robots: null, pages: [orgHome] };
    const without = buildGeo(crawl({ ...base, llms: { status: 404 } }));
    const withIt = buildGeo(crawl({ ...base, llms: { status: 200, body: "# Loja\n- [a](https://ex.com/)" } }));
    expect(without.items.find((i) => i.id === "llms-txt")!.status).toBe("warn");
    expect(without.items.find((i) => i.id === "llms-txt")!.detail).toMatch(/opcional/);
    expect(item(crawl({ llms: { status: 200, body: "<!doctype html><html>" } }), "llms-txt").status).toBe("warn");
    expect(item(crawl({}), "llms-txt").status).toBe("unknown");
    expect(without.score).toBe(withIt.score);
    expect(without.passed).toBe(withIt.passed);
  });

  it("dados estruturados: erro de sintaxe ou ausência falham; sem Organization na home é parcial", () => {
    const home = (jsonLd: { valid: boolean; types: string[] }[]) => crawl({ pages: [{ depth: 0, jsonLd }] });
    expect(item(home([{ valid: false, types: [] }]), "json-ld").status).toBe("fail");
    expect(item(home([]), "json-ld").status).toBe("fail");
    expect(item(home([{ valid: true, types: ["Article"] }]), "json-ld").status).toBe("warn");
    expect(item(crawl({}), "json-ld").status).toBe("unknown");
  });

  it("robôs de busca: regra própria e bloqueio geral contam; robôs de treino bloqueados são escolha e não pesam", () => {
    const search = crawl({ robots: "User-agent: PerplexityBot\nDisallow: /\n\nUser-agent: *\nDisallow: /privado/\n", pages: [orgHome] });
    expect(item(search, "robots-ai-search")).toMatchObject({ status: "fail" });
    expect(item(search, "robots-ai-search").detail).toContain("PerplexityBot");

    const all = crawl({ robots: "User-agent: *\nDisallow: /\n", pages: [orgHome] });
    expect(item(all, "robots-ai-search").status).toBe("fail");

    // bloquear só o treino (GPTBot) não tira o site das respostas com busca
    const training = buildGeo(crawl({ robots: "User-agent: GPTBot\nDisallow: /\n", pages: [orgHome] }));
    expect(training.items.find((i) => i.id === "robots-ai-search")!.status).toBe("pass");
    expect(training.items.find((i) => i.id === "robots-ai-training")!.status).toBe("warn");
    expect(training).toMatchObject({ score: 100, passed: 3, total: 3 });

    expect(item(crawl({ robots: null }), "robots-ai-search").status).toBe("pass");
  });

  it("conteúdo sem JavaScript: home vazia falha; página com H1 só no JS é parcial", () => {
    expect(item(crawl({ pages: [{ ...orgHome, jsShell: true, jsFramework: "Next.js" }] }), "js-content").status).toBe("fail");
    const h1 = crawl({ pages: [orgHome, { depth: 1, jsonLd: [], jsFramework: "Next.js", headings: [] }] });
    expect(item(h1, "js-content").status).toBe("warn");
    expect(item(crawl({ pages: [orgHome] }), "js-content").status).toBe("pass");
  });

  it("nota: parcial vale metade e item sem dados fica de fora", () => {
    const geo = buildGeo(crawl({ robots: "User-agent: OAI-SearchBot\nDisallow: /\n", pages: [{ depth: 0, jsonLd: [{ valid: true, types: ["Article"] }] }] }));
    // robôs de busca bloqueados (0) + dados estruturados parcial (0,5) + conteúdo no HTML (1) = 1,5 de 3
    expect(geo.score).toBe(50);
    expect(geo.passed).toBe(1);
  });
});

describe("GEO: sem robots.txt nao diz que o robots.txt libera", () => {
  it("robots.txt ausente: rotulo proprio, sem afirmar que o arquivo libera os robos", () => {
    const c = crawl({ robots: null, pages: [orgHome] });
    const search = item(c, "robots-ai-search");
    expect(search.status).toBe("pass");
    expect(search.label).toMatch(/Sem robots\.txt/);
    expect(search.label).not.toMatch(/^robots\.txt libera/);
    expect(item(c, "robots-ai-training").label).toMatch(/Sem robots\.txt/);
  });

  it("robots.txt presente mantem o rotulo original", () => {
    const c = crawl({ robots: "User-agent: *\nDisallow: /admin/\n", pages: [orgHome] });
    expect(item(c, "robots-ai-search").label).toMatch(/^robots\.txt libera/);
  });

  it("llms.txt ausente continua opcional (a tela mostra Opcional, nao Parcial)", () => {
    const it = item(crawl({ llms: { status: 404 } }), "llms-txt");
    expect(it.optional).toBe(true);
    expect(it.status).toBe("warn");
  });
});