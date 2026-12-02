import { describe, expect, it } from "vitest";
import { parseRobots } from "@/lib/crawler/robots";
import type { CrawlResult } from "@/lib/crawler/types";
import { buildGeo } from "@/lib/geo";

const origin = "https://ex.com";

function crawl(opts: { robots?: string | null; llms?: { status: number; body?: string }; pages?: { depth: number; jsonLd: { valid: boolean; types: string[] }[] }[] }): CrawlResult {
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
    })),
  } as unknown as CrawlResult;
}

const item = (c: CrawlResult, id: string) => buildGeo(c).items.find((i) => i.id === id)!;

describe("GEO: otimização para IAs", () => {
  it("site pronto: llms.txt, JSON-LD com Organization e os três robôs liberados", () => {
    const geo = buildGeo(
      crawl({
        robots: "User-agent: *\nDisallow: /admin/\n",
        llms: { status: 200, body: "# Loja\n\n> resumo\n\n- [Início](https://ex.com/)" },
        pages: [{ depth: 0, jsonLd: [{ valid: true, types: ["Organization"] }] }],
      }),
    );
    expect(geo.items.map((i) => i.id)).toEqual(["llms-txt", "json-ld", "robots-gptbot", "robots-claudebot", "robots-google-extended"]);
    expect(geo.items.every((i) => i.status === "pass")).toBe(true);
    expect(geo).toMatchObject({ score: 100, passed: 5, total: 5 });
  });

  it("llms.txt: ausente falha, HTML no lugar do arquivo é parcial, sem resposta não conta na nota", () => {
    expect(item(crawl({ llms: { status: 404 } }), "llms-txt").status).toBe("fail");
    expect(item(crawl({ llms: { status: 200, body: "<!doctype html><html>" } }), "llms-txt").status).toBe("warn");
    expect(item(crawl({}), "llms-txt").status).toBe("unknown");
  });

  it("JSON-LD: erro de sintaxe ou ausência falham; sem Organization na home é parcial", () => {
    const home = (jsonLd: { valid: boolean; types: string[] }[]) => crawl({ pages: [{ depth: 0, jsonLd }] });
    expect(item(home([{ valid: false, types: [] }]), "json-ld").status).toBe("fail");
    expect(item(home([]), "json-ld").status).toBe("fail");
    expect(item(home([{ valid: true, types: ["Article"] }]), "json-ld").status).toBe("warn");
    expect(item(crawl({}), "json-ld").status).toBe("unknown");
  });

  it("robots.txt: regra própria do robô e bloqueio geral contam; liberar um robô vence o bloqueio geral", () => {
    const own = crawl({ robots: "User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /privado/\n" });
    expect(item(own, "robots-gptbot").status).toBe("fail");
    expect(item(own, "robots-claudebot").status).toBe("pass");

    const all = crawl({ robots: "User-agent: *\nDisallow: /\n\nUser-agent: ClaudeBot\nAllow: /\n" });
    expect(item(all, "robots-gptbot")).toMatchObject({ status: "fail" });
    expect(item(all, "robots-gptbot").detail).toMatch(/todos os robôs/);
    expect(item(all, "robots-claudebot").status).toBe("pass");

    expect(item(crawl({ robots: null }), "robots-google-extended").status).toBe("pass");
  });

  it("nota: parcial vale metade e item sem dados fica de fora", () => {
    const geo = buildGeo(crawl({ robots: "User-agent: GPTBot\nDisallow: /\n", pages: [{ depth: 0, jsonLd: [{ valid: true, types: ["Article"] }] }] }));
    // json-ld parcial (0,5) + GPTBot bloqueado (0) + 2 robôs liberados (2) = 2,5 de 4 conferidos
    expect(geo.score).toBe(63);
    expect(geo.passed).toBe(2);
  });
});
