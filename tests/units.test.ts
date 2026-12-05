import { describe, expect, it } from "vitest";
import { assertPublicHost, isPrivateAddress } from "@/lib/crawler/guard";
import { isAllowedByRobots, parseRobots } from "@/lib/crawler/robots";
import { normalizeInputUrl, resolveHref } from "@/lib/crawler/url";
import { scoreReport } from "@/lib/scoring";

describe("robots.txt", () => {
  const r = parseRobots("x", 200, "User-agent: *\nDisallow: /admin\nAllow: /admin/public\nDisallow: /*.pdf$\n", "Hedoseo-Bot/0.1");
  it("aplica a regra de maior prefixo", () => {
    expect(isAllowedByRobots(r, "https://a.com/admin/x")).toBe(false);
    expect(isAllowedByRobots(r, "https://a.com/admin/public/x")).toBe(true);
    expect(isAllowedByRobots(r, "https://a.com/blog")).toBe(true);
  });
  it("suporta * e $", () => {
    expect(isAllowedByRobots(r, "https://a.com/f/doc.pdf")).toBe(false);
    expect(isAllowedByRobots(r, "https://a.com/f/doc.pdf?x=1")).toBe(true);
  });
  it("prefere o grupo específico do nosso robô", () => {
    const g = parseRobots("x", 200, "User-agent: *\nDisallow: /\n\nUser-agent: hedoseo-bot\nAllow: /\n", "Hedoseo-Bot/0.1");
    expect(isAllowedByRobots(g, "https://a.com/")).toBe(true);
  });
  it("404 libera tudo", () => {
    expect(isAllowedByRobots(parseRobots("x", 404, "", "b"), "https://a.com/a")).toBe(true);
  });
});

describe("proteção SSRF", () => {
  it.each(["127.0.0.1", "10.1.2.3", "192.168.0.1", "172.16.5.5", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1"])(
    "bloqueia %s",
    (ip) => expect(isPrivateAddress(ip)).toBe(true),
  );
  // O Node escreve o IPv4 mapeado em hexa (new URL("http://[::ffff:127.0.0.1]/").hostname === "[::ffff:7f00:1]").
  it.each(["::ffff:7f00:1", "::ffff:a9fe:a9fe", "::ffff:a00:1", "::7f00:1", "64:ff9b::7f00:1", "2002:7f00:1::", "fe80::1"])(
    "bloqueia IPv6 que embute IPv4 interno: %s",
    (ip) => expect(isPrivateAddress(ip)).toBe(true),
  );
  it.each(["http://[::ffff:127.0.0.1]/", "http://[::ffff:169.254.169.254]/", "http://[::1]/"])(
    "recusa a URL %s",
    async (url) => {
      await expect(assertPublicHost(url)).rejects.toThrow();
    },
  );
  it.each(["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111", "2001:4860:4860::8888"])("permite IP público %s", (ip) =>
    expect(isPrivateAddress(ip)).toBe(false),
  );
  it("recusa localhost", async () => {
    await expect(assertPublicHost("http://localhost:3000")).rejects.toThrow();
  });
});

describe("URLs", () => {
  it("normaliza entrada sem protocolo", () => expect(normalizeInputUrl("exemplo.com").toString()).toBe("https://exemplo.com/"));
  it("ignora mailto/javascript/âncora", () => {
    expect(resolveHref("mailto:a@b.com", "https://a.com")).toBeNull();
    expect(resolveHref("javascript:void(0)", "https://a.com")).toBeNull();
    expect(resolveHref("#topo", "https://a.com")).toBeNull();
  });
  it("resolve relativo e remove hash", () => expect(resolveHref("../b#x", "https://a.com/x/y")).toBe("https://a.com/b"));
});

describe("pontuação", () => {
  it("100 sem problemas", () => expect(scoreReport([], 10).score).toBe(100));
  it("crítico pesa mais que aviso", () => {
    const mk = (severity: "critical" | "warning") => [
      { id: "x", category: "onpage" as const, severity, title: "", description: "", recommendation: "", affectedUrls: ["a"] },
    ];
    expect(scoreReport(mk("critical"), 10).score).toBeLessThan(scoreReport(mk("warning"), 10).score);
  });
});
