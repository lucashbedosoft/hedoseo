import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AuditError,
  failureFromResponse,
  hasSessionCookie,
  normalizeUrl,
  parseRetryAfter,
  parseSavedAudit,
  prefilledSiteFromHash,
  runAudit,
  safeInternalPath,
  toggleWww,
  urlFromSearch,
} from "@/lib/run-audit";
import { checkStats } from "@/components/audit/AuditInfo";
import { ALL_CHECKS } from "@/lib/checks";
import { founderLinks, hasFounder, FOUNDER } from "@/lib/founder";

const report = { url: "https://example.com/", score: 90, issues: [], categories: [], scannedAt: "2026-12-03T12:00:00Z", pagesCrawled: 1 };

function respond(status: number, body: unknown, headers: Record<string, string> = {}) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } }));
}

afterEach(() => vi.unstubAllGlobals());

describe("runAudit: nunca mostra relatório falso em produção", () => {
  it("rede caiu (fetch lança) -> AuditError network, sem mock", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    const err = await runAudit("https://example.com/", "pt", { devMock: false }).catch((e) => e);
    expect(err).toBeInstanceOf(AuditError);
    expect((err as AuditError).failure).toEqual({ kind: "network" });
  });

  it("rota 404 em produção -> erro do servidor, sem mock", async () => {
    vi.stubGlobal("fetch", respond(404, {}));
    const err = (await runAudit("https://example.com/", "pt", { devMock: false }).catch((e) => e)) as AuditError;
    expect(err.failure.kind).toBe("server");
  });

  it("em desenvolvimento, rede caída usa o exemplo marcado como mock", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("x"))));
    const r = await runAudit("https://example.com/", "pt", { devMock: true });
    expect(r.isMock).toBe(true);
  });

  it("200 com relatório -> devolve o relatório", async () => {
    vi.stubGlobal("fetch", respond(200, report));
    const r = await runAudit("https://example.com/", "pt", { devMock: false });
    expect(r).toEqual({ report, isMock: false });
  });

  it("200 com corpo estranho -> erro, não um relatório vazio", async () => {
    vi.stubGlobal("fetch", respond(200, { ok: true }));
    const err = (await runAudit("https://example.com/", "pt", { devMock: false }).catch((e) => e)) as AuditError;
    expect(err.failure.kind).toBe("server");
  });

  it("429 lê o Retry-After", async () => {
    vi.stubGlobal("fetch", respond(429, { error: "devagar" }, { "retry-after": "42" }));
    const err = (await runAudit("https://example.com/", "pt", { devMock: false }).catch((e) => e)) as AuditError;
    expect(err.failure).toEqual({ kind: "rate", retryAfterSec: 42, message: "devagar" });
  });
});

describe("failureFromResponse", () => {
  it("402 guarda código, plano, limites, uso e o link de planos", () => {
    const f = failureFromResponse(402, {
      error: "Seu plano não permite auditar mais sites diferentes neste mês.",
      code: "quota_sites",
      plan: "free",
      limits: { auditsPerMonth: 5, maxSitesPerMonth: 1, maxPagesPerAudit: 25, crawl: {} },
      usage: { audits: 1, sites: 1 },
      upgradeUrl: "/precos",
    });
    expect(f).toMatchObject({
      kind: "quota",
      code: "quota_sites",
      plan: "free",
      limits: { maxSitesPerMonth: 1, auditsPerMonth: 5 },
      usage: { audits: 1, sites: 1 },
      upgradeUrl: "/precos",
    });
  });

  it("402 com upgradeUrl externo é descartado", () => {
    for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)"]) {
      const f = failureFromResponse(402, { code: "quota_audits", upgradeUrl: bad });
      expect(f.kind === "quota" && f.upgradeUrl).toBeFalsy();
    }
  });

  it("422 e 504 viram erro do site com title, error e hint da API", () => {
    expect(failureFromResponse(422, { code: "dns", title: "T", error: "E", hint: "H" })).toEqual({
      kind: "site",
      status: 422,
      code: "dns",
      title: "T",
      message: "E",
      hint: "H",
    });
    expect(failureFromResponse(504, "<html>timeout</html>")).toMatchObject({ kind: "site", status: 504 });
  });

  it("400 é endereço inválido; 503 é falha nossa", () => {
    expect(failureFromResponse(400, { error: "URL inválida" })).toEqual({ kind: "invalid", message: "URL inválida" });
    expect(failureFromResponse(503, { title: "X" })).toMatchObject({ kind: "server", status: 503, title: "X" });
  });
});

describe("utilitários", () => {
  it("parseRetryAfter: segundos, data HTTP e lixo", () => {
    expect(parseRetryAfter("30")).toBe(30);
    expect(parseRetryAfter(new Date(Date.UTC(2026, 0, 1, 0, 1)).toUTCString(), Date.UTC(2026, 0, 1))).toBe(60);
    expect(parseRetryAfter("amanhã")).toBeNull();
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("999999")).toBe(24 * 3600);
  });

  it("safeInternalPath só aceita caminho do próprio site", () => {
    expect(safeInternalPath("/en/pricing")).toBe("/en/pricing");
    expect(safeInternalPath("//x.com")).toBeUndefined();
    expect(safeInternalPath("https://x.com")).toBeUndefined();
    expect(safeInternalPath(42)).toBeUndefined();
  });

  it("toggleWww põe e tira o www", () => {
    expect(toggleWww("https://example.com/")).toBe("https://www.example.com/");
    expect(toggleWww("https://www.example.com/a")).toBe("https://example.com/a");
  });

  it("normalizeUrl e ?url= aceitam só http(s) com domínio", () => {
    expect(normalizeUrl("example.com")).toBe("https://example.com/");
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("localhost")).toBeNull();
    expect(urlFromSearch("?url=exemplo.com.br")).toBe("https://exemplo.com.br/");
    expect(urlFromSearch("?url=javascript%3Aalert(1)")).toBeNull();
    expect(urlFromSearch("?x=1")).toBeNull();
  });

  it("preserva o endereço da home no fragmento sem iniciar uma auditoria", () => {
    const draft = "www.exemplo.com.br/página?a=1&b=2";
    const hash = "#" + new URLSearchParams({ site: draft });
    expect(prefilledSiteFromHash(hash)).toBe(draft);
    expect(prefilledSiteFromHash("#exemplo")).toBeNull();
    expect(prefilledSiteFromHash("#site=%20")).toBeNull();
    expect(urlFromSearch(hash)).toBeNull();
  });

  it("parseSavedAudit valida idioma e formato", () => {
    const saved = { url: "https://example.com/", savedAt: "2026-12-03T12:00:00Z", lang: "pt", report };
    expect(parseSavedAudit(JSON.stringify(saved), "pt")?.url).toBe("https://example.com/");
    expect(parseSavedAudit(JSON.stringify(saved), "en")).toBeNull();
    expect(parseSavedAudit("{quebrado", "pt")).toBeNull();
    expect(parseSavedAudit(JSON.stringify({ ...saved, report: { score: "x" } }), "pt")).toBeNull();
  });

  it("hasSessionCookie reconhece o cookie do Supabase, inteiro ou em pedaços", () => {
    expect(hasSessionCookie("a=1; sb-abcd-auth-token=base64-xyz")).toBe(true);
    expect(hasSessionCookie("sb-abcd-auth-token.0=xyz; b=2")).toBe(true);
    expect(hasSessionCookie("sb-abcd-auth-token=; b=2")).toBe(false);
    expect(hasSessionCookie("a=1")).toBe(false);
  });
});

describe("conteúdo da página de auditoria", () => {
  it("o número de verificações sai do registro de checks", () => {
    const s = checkStats();
    expect(s.total).toBe(ALL_CHECKS.length);
    expect(s.own + s.pageSpeed).toBe(s.total);
    expect(s.byCategory.reduce((a, c) => a + c.count, 0)).toBe(s.total);
  });
});

describe("fundador", () => {
  it("sem nome e bio, a seção não aparece", () => {
    expect(hasFounder({ ...FOUNDER, name: "" })).toBe(false);
    expect(hasFounder({ ...FOUNDER, name: "Fulano", bio: { pt: "Oi", en: "Hi" } })).toBe(true);
  });

  it("só links https entram", () => {
    const links = founderLinks({
      ...FOUNDER,
      links: [
        { label: "LinkedIn", url: "https://linkedin.com/in/x" },
        { label: "Ruim", url: "javascript:alert(1)" },
        { label: "Http", url: "http://x.com" },
      ],
    });
    expect(links.map((l) => l.label)).toEqual(["LinkedIn"]);
  });
});
