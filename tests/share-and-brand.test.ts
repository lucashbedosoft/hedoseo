import { describe, expect, it } from "vitest";
import { MemoryBillingStore } from "@/lib/billing/store-memory";
import { MAX_LOGO_BYTES, validateBrandInput } from "@/lib/branding";
import { generateShareToken, isValidShareToken, publicReportPath } from "@/lib/history/share";

const VALID_PNG = `data:image/png;base64,${Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]).toString("base64")}`;

describe("share tokens", () => {
  it("gera tokens válidos e monta rotas PT/EN", () => {
    const token = generateShareToken();
    expect(isValidShareToken(token)).toBe(true);
    expect(isValidShareToken("curto")).toBe(false);
    expect(isValidShareToken("invalido/com/barra/123456789012")).toBe(false);
    expect(publicReportPath(token, "pt")).toBe(`/relatorio/${token}`);
    expect(publicReportPath(token, "en")).toBe(`/en/report/${token}`);
  });
});

describe("branding validation", () => {
  it("aceita PNG válido e rejeita SVG, cabeçalho falsificado e arquivo acima de 120 KB", () => {
    const ok = validateBrandInput({ name: "Agência Alpha", contact: "alpha.com", logo: VALID_PNG });
    expect(ok.ok).toBe(true);

    const svg = validateBrandInput({
      name: "Agência",
      logo: `data:image/svg+xml;base64,${Buffer.from("<svg/>").toString("base64")}`,
    });
    expect(svg.ok).toBe(false);

    const spoofed = validateBrandInput({
      name: "Agência",
      logo: `data:image/png;base64,${Buffer.from("not-a-png-header-1234").toString("base64")}`,
    });
    expect(spoofed.ok).toBe(false);

    const bigBuf = Buffer.alloc(MAX_LOGO_BYTES + 10, 0);
    bigBuf[0] = 0x89;
    bigBuf[1] = 0x50;
    bigBuf[2] = 0x4e;
    bigBuf[3] = 0x47;
    const tooBig = validateBrandInput({
      name: "Agência",
      logo: `data:image/png;base64,${bigBuf.toString("base64")}`,
    });
    expect(tooBig.ok).toBe(false);
  });
});

describe("MemoryBillingStore: relink de conta órfã e marca da agência", () => {
  it("religa conta recriada com o mesmo e-mail preservando assinatura, uso, silenciados e marca", async () => {
    const store = new MemoryBillingStore();
    await store.ensureAccount("old-uuid", "cliente@agencia.com");
    await store.createSubscription({ accountId: "old-uuid", plan: "agency", method: "card" });
    await store.muteIssue("old-uuid", "site.com", "noindex");
    await store.setBrand("old-uuid", { name: "Agência Beta", contact: "beta.com", logo: VALID_PNG });

    const relinked = await store.ensureAccount("new-uuid", "cliente@agencia.com");
    expect(relinked.id).toBe("new-uuid");
    expect((await store.listSubscriptions("new-uuid")).length).toBe(1);
    expect(await store.listMutedIssues("new-uuid", "site.com")).toEqual(["noindex"]);
    expect((await store.getBrand("new-uuid")).name).toBe("Agência Beta");
  });
});
