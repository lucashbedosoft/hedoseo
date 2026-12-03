import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { GET as enNotFound } from "@/app/(en)/en/[...rest]/route";
import { POST as cspReport } from "@/app/api/csp-report/route";
import { BOT_FACTS, BOT_PATH } from "@/content/bot";
import { GUIDES_EN, guidePathEn } from "@/content/guides-en";
import { GUIAS } from "@/content/guias";
import { DEFAULT_CRAWL_OPTIONS } from "@/lib/crawler/types";
import { isAllowedByRobots, parseRobots } from "@/lib/crawler/robots";
import { ogBase, ogCommon, ogImage } from "@/lib/og";
import { FOUNDER, OG_IMAGE, OG_IMAGE_EN, SITE_URL, SUPPORT_EMAIL, organizationJsonLd } from "@/lib/site";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("Open Graph por idioma", () => {
  it("ogBase traz imagem, tipo, nome do site e locale do idioma", () => {
    expect(ogBase("pt")).toEqual({ type: "website", siteName: "Hedoseo", locale: "pt_BR", images: [OG_IMAGE] });
    expect(ogBase("en")).toEqual({ type: "website", siteName: "Hedoseo", locale: "en_US", images: [OG_IMAGE_EN] });
    expect(ogImage("en").url).toBe("/og-en.jpg");
  });

  it("ogCommon não tem `images`, para não esconder a opengraph-image dos guias", () => {
    expect(ogCommon("en")).not.toHaveProperty("images");
    expect(ogCommon("pt")).toEqual({ siteName: "Hedoseo", locale: "pt_BR" });
  });

  it("a imagem em inglês existe e é JPEG", () => {
    const buf = readFileSync(new URL("../public/og-en.jpg", import.meta.url));
    expect(buf.subarray(0, 3).toString("hex")).toBe("ffd8ff");
  });
});

describe("Organization (JSON-LD)", () => {
  it("tem o mesmo @id da home e contato com o e-mail de suporte", () => {
    const org = organizationJsonLd();
    expect(org["@id"]).toBe(`${SITE_URL}/#org`);
    expect(org.email).toBe(SUPPORT_EMAIL);
    expect(org.contactPoint).toMatchObject({ "@type": "ContactPoint", email: SUPPORT_EMAIL });
    // sem dados do fundador, nada de founder inventado
    if (!FOUNDER) expect(org).not.toHaveProperty("founder");
    expect(org).not.toHaveProperty("aggregateRating");
  });

  it("o e-mail de suporte é o mesmo das páginas legais", () => {
    const legal = read("src/components/site/Legal.tsx").match(/CONTACT_EMAIL = "([^"]+)"/)?.[1];
    expect(legal).toBe(SUPPORT_EMAIL);
  });
});

describe("sitemap e robots", () => {
  const entries = sitemap();
  const urls = entries.map((e) => e.url);

  it("toda URL tem lastModified e aparece uma vez só", () => {
    for (const e of entries) expect(e.lastModified, e.url).toBeTruthy();
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("inclui /bot e /en/bot com hreflang recíproco", () => {
    const pt = entries.find((e) => e.url === `${SITE_URL}${BOT_PATH.pt}`);
    const en = entries.find((e) => e.url === `${SITE_URL}${BOT_PATH.en}`);
    expect(pt?.alternates?.languages).toMatchObject({ "pt-BR": `${SITE_URL}/bot`, en: `${SITE_URL}/en/bot`, "x-default": `${SITE_URL}/bot` });
    expect(en?.alternates?.languages).toEqual(pt?.alternates?.languages);
  });

  it("hreflang de todas as URLs inclui a própria URL e volta da tradução", () => {
    const byUrl = new Map(entries.map((e) => [e.url, e.alternates?.languages as Record<string, string>]));
    for (const e of entries) {
      const langs = e.alternates?.languages as Record<string, string>;
      expect(Object.values(langs), e.url).toContain(e.url);
      for (const other of Object.values(langs)) {
        const back = byUrl.get(other);
        expect(back, `${other} (de ${e.url}) está no sitemap`).toBeTruthy();
        expect(Object.values(back!), `${other} aponta de volta para ${e.url}`).toContain(e.url);
      }
    }
  });

  it("termos e privacidade usam a data das páginas legais", () => {
    const legal = read("src/components/site/Legal.tsx").match(/LEGAL_UPDATED = "([^"]+)"/)?.[1];
    expect(entries.find((e) => e.url === `${SITE_URL}/termos`)?.lastModified).toBe(legal);
    expect(entries.find((e) => e.url === `${SITE_URL}/en/privacy`)?.lastModified).toBe(legal);
  });

  it("robots.txt sem a diretiva Host", () => {
    expect(robots()).not.toHaveProperty("host");
  });

  it("llms.txt lista todas as páginas do sitemap, nos dois idiomas", () => {
    const llms = read("public/llms.txt");
    for (const u of urls) {
      const asListed = u === `${SITE_URL}/` ? `(${SITE_URL}/)` : `(${u})`;
      expect(llms, u).toContain(asListed);
    }
    expect(llms).toContain("## English");
    expect(GUIAS.length + GUIDES_EN.length).toBeGreaterThan(0);
  });
});

describe("next.config", () => {
  it("metadados sempre no <head>: htmlLimitedBots casa com navegador, Googlebot e curl", () => {
    const re = nextConfig.htmlLimitedBots!;
    for (const ua of [
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Screaming Frog SEO Spider/21.0",
      "curl/8.5.0",
    ])
      expect(new RegExp(re.source, "i").test(ua), ua).toBe(true);
  });

  it("sem X-Powered-By e com CSP em modo de relatório", async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    const rules = await nextConfig.headers!();
    const all = rules.find((r) => r.source === "/(.*)")!.headers;
    const csp = all.find((h) => h.key === "Content-Security-Policy-Report-Only")?.value ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("report-uri /api/csp-report");
    // fora do modo de desenvolvimento, nada de eval
    expect(csp).not.toContain("unsafe-eval");
    // ainda só relatório: a política que bloqueia de verdade entra depois de ver os relatórios
    expect(all.some((h) => h.key === "Content-Security-Policy")).toBe(false);
  });
});

describe("security.txt", () => {
  it("tem contato e validade no futuro, menor que um ano e meio", () => {
    const txt = read("public/.well-known/security.txt");
    expect(txt).toMatch(new RegExp(`^Contact: mailto:${SUPPORT_EMAIL.replace(".", "\\.")}$`, "m"));
    const expires = Date.parse(txt.match(/^Expires: (.+)$/m)?.[1] ?? "");
    expect(expires).toBeGreaterThan(Date.now());
    expect(expires - Date.now()).toBeLessThan(548 * 24 * 3600 * 1000);
    expect(txt).toMatch(/^Canonical: https:\/\/hedoseo\.com\.br\/\.well-known\/security\.txt$/m);
  });
});

describe("/bot", () => {
  it("usa o User-Agent e o token reais do crawler", () => {
    expect(BOT_FACTS.userAgent).toBe(DEFAULT_CRAWL_OPTIONS.userAgent);
    expect(BOT_FACTS.userAgent).toContain(`${SITE_URL}/bot`);
    expect(BOT_FACTS.token).toBe("Hedoseo-Bot");
  });

  it("o exemplo de bloqueio da página bloqueia mesmo o robô", () => {
    const r = parseRobots("https://x.com/robots.txt", 200, `User-agent: ${BOT_FACTS.token}\nDisallow: /`, DEFAULT_CRAWL_OPTIONS.userAgent);
    expect(isAllowedByRobots(r, "https://x.com/qualquer")).toBe(false);
  });

  it("números coerentes: grátis menor que os planos pagos", () => {
    expect(BOT_FACTS.freePages).toBeLessThan(Math.min(...BOT_FACTS.paidPages));
    expect(BOT_FACTS.freeConcurrency).toBeLessThanOrEqual(BOT_FACTS.maxConcurrency);
    expect(BOT_FACTS.freeBudgetSeconds).toBeLessThanOrEqual(BOT_FACTS.maxBudgetSeconds);
  });
});

describe("404 em inglês", () => {
  it("responde 404 com HTML completo em inglês, noindex e links para os guias", async () => {
    const res = enNotFound();
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toMatch(/^<!DOCTYPE html>\s*<html lang="en">/);
    expect(html).toContain("<title>Page not found | Hedoseo</title>");
    expect(html).toContain('<meta name="robots" content="noindex, follow">');
    for (const g of GUIDES_EN) expect(html).toContain(`href="${guidePathEn(g.slug)}"`);
    // um <h1> só e nenhum script
    expect(html.match(/<h1>/g)).toHaveLength(1);
    expect(html).not.toContain("<script");
  });
});

describe("/api/csp-report", () => {
  afterEach(() => vi.restoreAllMocks());

  it("registra uma linha curta, sem query string, e responde 204", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const body = JSON.stringify({
      "csp-report": {
        "document-uri": "https://hedoseo.com.br/precos?token=segredo",
        "effective-directive": "script-src-elem",
        "blocked-uri": "https://evil.example/x.js?a=1\nlinha",
      },
    });
    const res = await cspReport(new Request("http://localhost/api/csp-report", { method: "POST", body, headers: { "x-forwarded-for": "10.0.0.1" } }));
    expect(res.status).toBe(204);
    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0][0]);
    expect(line).toContain("script-src-elem https://evil.example/x.js em https://hedoseo.com.br/precos");
    expect(line).not.toContain("segredo");
    expect(line).not.toContain("\n");
  });

  it("ignora corpo inválido ou grande demais", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const body of ["não é json", "x".repeat(9_000)]) {
      const res = await cspReport(new Request("http://localhost/api/csp-report", { method: "POST", body, headers: { "x-forwarded-for": "10.0.0.2" } }));
      expect(res.status).toBe(204);
    }
    expect(warn).not.toHaveBeenCalled();
  });
});
