/**
 * Checks rígidos (motor v4): lacunas de SEO e GEO que uma auditoria real de outro site expôs.
 * Cada check tem um caso que deve ser apontado e um que não deve.
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runChecks } from "@/lib/audit";
import { ALL_CHECKS } from "@/lib/checks";
import { parsePage } from "@/lib/crawler/parse";
import { runProbes } from "@/lib/crawler/probes";
import { parseRobots } from "@/lib/crawler/robots";
import type { CrawlResult, PageData } from "@/lib/crawler/types";
import type { Issue } from "@/lib/report-types";

const ORIGIN = "https://site.com.br";
const words = (n: number) => Array.from({ length: n }, (_, i) => `palavra${i % 97}`).join(" ");

function page(path: string, body: string, head = ""): PageData {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Página de exemplo</title>${head}</head><body>${body}</body></html>`;
  const url = `${ORIGIN}${path}`;
  return parsePage(
    { url, finalUrl: url, status: 200, redirectChain: [], headers: { "content-type": "text/html" }, body: html, bytes: html.length, ttfbMs: 50, totalMs: 100 },
    ORIGIN,
    1,
  );
}

const ld = (o: unknown) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;

function crawlOf(pages: PageData[], extra: Partial<CrawlResult> = {}): CrawlResult {
  return {
    startUrl: `${ORIGIN}/`,
    origin: ORIGIN,
    pages,
    robots: parseRobots(`${ORIGIN}/robots.txt`, 404, "", "Hedoseo-Bot"),
    sitemap: { sources: [], urls: [] },
    linkStatus: new Map(),
    inlinks: new Map(),
    blockedByRobots: [],
    durationMs: 0,
    ...extra,
  };
}

async function run(crawl: CrawlResult, id: string, lang: "pt" | "en" = "pt"): Promise<Issue | undefined> {
  const check = ALL_CHECKS.find((c) => c.id === id);
  expect(check, id).toBeDefined();
  return (await runChecks(crawl, [check!], lang))[0];
}

const faq = (qs: string[]) =>
  ld({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: qs.map((q) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: "Resposta." } })),
  });

describe("schema-faq-not-visible", () => {
  const qs = ["Quanto custa a consultoria?", "Vocês atendem em São Paulo?", "Qual o prazo de entrega?"];

  it("aponta FAQPage cujas perguntas não estão no texto da página", async () => {
    const p = page("/faq", `<h1>Serviços</h1><p>${words(80)}</p>`, faq(qs));
    expect(p.faqVisibility).toEqual({ total: 3, missing: qs });
    const i = await run(crawlOf([p]), "schema-faq-not-visible");
    expect(i).toMatchObject({ severity: "notice", affectedUrls: [p.url] });
    expect(i!.description).toContain("3 de 3");
    expect((await run(crawlOf([p]), "schema-faq-not-visible", "en"))!.description).toContain("3 of 3");
  });

  it("não aponta quando as perguntas estão na página (caixa, acento e espaços diferentes, inclusive em acordeão)", async () => {
    const body = `<h1>Dúvidas</h1><details><summary>QUANTO custa a  consultoria?</summary><p>R$ 100.</p></details><h3>Vocês atendem em Sao Paulo</h3><p>Sim.</p><p>${words(40)}</p>`;
    const p = page("/faq", body, faq(qs));
    // 1 de 3 faltando não é "a maioria"
    expect(p.faqVisibility?.missing).toEqual(["Qual o prazo de entrega?"]);
    expect(await run(crawlOf([p]), "schema-faq-not-visible")).toBeUndefined();
  });
});

describe("schema-structure-invalid", () => {
  it("aponta @type junto de @graph no topo e ItemList sem itens", async () => {
    const p = page(
      "/",
      `<h1>Início</h1><p>${words(50)}</p>`,
      ld({ "@context": "https://schema.org", "@type": "WebSite", name: "Site", "@graph": [{ "@type": "Organization", name: "Empresa" }] }) +
        ld({ "@context": "https://schema.org", "@type": "ItemList", name: "Produtos" }),
    );
    const i = await run(crawlOf([p]), "schema-structure-invalid");
    expect(i?.affectedUrls).toEqual([p.url]);
    expect(i!.description).toContain("@graph");
    expect(i!.description).toContain("itemListElement");
  });

  it("não aponta @graph correto nem ItemList com itens", async () => {
    const p = page(
      "/",
      `<h1>Início</h1><p>${words(50)}</p>`,
      ld({ "@context": "https://schema.org", "@graph": [{ "@type": "WebSite", name: "Site" }, { "@type": "ItemList", itemListElement: [{ "@type": "ListItem", position: 1, url: `${ORIGIN}/a` }] }] }),
    );
    expect(await run(crawlOf([p]), "schema-structure-invalid")).toBeUndefined();
  });
});

describe("ai-question-unanswered", () => {
  it("aponta H2 em forma de pergunta sem resposta antes do próximo subtítulo", async () => {
    const p = page("/guia", `<h1>Guia</h1><p>${words(60)}</p><h2>Como funciona o serviço?</h2><p>Veja abaixo.</p><h2>Planos</h2><p>${words(60)}</p>`);
    expect(p.unansweredQuestions).toEqual(["Como funciona o serviço?"]);
    const i = await run(crawlOf([p]), "ai-question-unanswered");
    expect(i).toMatchObject({ severity: "notice", advisory: true, affectedUrls: [p.url] });
  });

  it("não aponta pergunta respondida (inclusive em acordeão), título curto nem pergunta no rodapé", async () => {
    const p = page(
      "/guia",
      `<h1>Guia</h1><h2>Como funciona o serviço?</h2><p>${words(25)}</p>` +
        `<div class="faq"><button><h3>Qual o prazo de entrega?</h3></button><div class="panel"><p>${words(30)}</p></div></div>` +
        `<h2>Dúvidas?</h2><h2>Planos</h2><p>${words(30)}</p><footer><h3>Ficou com alguma dúvida?</h3></footer>`,
    );
    expect(p.unansweredQuestions).toEqual([]);
    expect(await run(crawlOf([p]), "ai-question-unanswered")).toBeUndefined();
  });
});

describe("llms-txt-broken-links", () => {
  it("aponta links do llms.txt com erro ou noindex e ignora os que estão no ar", async () => {
    const links = [
      { url: `${ORIGIN}/ok`, status: 200, noindex: false },
      { url: `${ORIGIN}/sumiu`, status: 404, noindex: false },
      { url: `${ORIGIN}/rascunho`, status: 200, noindex: true },
    ];
    const i = await run(crawlOf([page("/", "<h1>Início</h1>")], { probes: { llmsTxtLinks: links } }), "llms-txt-broken-links");
    expect(i).toMatchObject({ advisory: true, affectedUrls: [`${ORIGIN}/sumiu`, `${ORIGIN}/rascunho`] });
    expect(i!.description).toContain("(404)");
  });

  it("não aponta quando todos os links estão no ar", async () => {
    const probes = { llmsTxtLinks: [{ url: `${ORIGIN}/ok`, status: 200, noindex: false }] };
    expect(await run(crawlOf([page("/", "<h1>Início</h1>")], { probes }), "llms-txt-broken-links")).toBeUndefined();
  });

  describe("sonda: lê os links do /llms.txt", () => {
    let server: http.Server;
    let base: string;
    beforeAll(async () => {
      server = http.createServer((req, res) => {
        const send = (status: number, body: string, headers: Record<string, string> = {}) => {
          res.writeHead(status, { "content-type": "text/html", ...headers });
          res.end(body);
        };
        if (req.url === "/llms.txt")
          return send(200, `# Site\n> Resumo\n- [Ok](${base}/ok)\n- [Sumiu](/sumiu)\n- [Rascunho](${base}/rascunho)\n- [Fora](https://exemplo.org/x)\n`, { "content-type": "text/plain" });
        if (req.url === "/ok") return send(200, "<html><body>ok</body></html>");
        if (req.url === "/rascunho") return send(200, '<html><head><meta name="robots" content="noindex"></head></html>');
        send(404, "não existe");
      });
      await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
      base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });
    afterAll(() => server.close());

    it("só testa links do próprio site e marca 404 e noindex", async () => {
      const probes = await runProbes(base, { timeoutMs: 3000, userAgent: "Hedoseo-Bot", allowPrivateHosts: true });
      expect(probes.llmsTxtLinks).toEqual([
        { url: `${base}/ok`, status: 200, noindex: false },
        { url: `${base}/sumiu`, status: 404, noindex: false },
        { url: `${base}/rascunho`, status: 200, noindex: true },
      ]);
    });

    it("sem liberar endereço interno, o guard bloqueia (nenhum link testado)", async () => {
      const probes = await runProbes(base, { timeoutMs: 3000, userAgent: "Hedoseo-Bot", allowPrivateHosts: false });
      expect(probes.llmsTxtLinks).toBeUndefined();
    });
  });
});
