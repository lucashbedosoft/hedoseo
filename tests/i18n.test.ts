import { describe, expect, it } from "vitest";
import { formatDate, formatMoney, formatNumber, languageAlternates } from "../src/lib/i18n";

describe("i18n", () => {
  it("formata reais sem centavos por padrão", () => {
    expect(formatMoney(147).replace(/\s/g, " ")).toBe("R$ 147");
    expect(formatMoney(2700).replace(/\s/g, " ")).toBe("R$ 2.700");
  });
  it("formata números e datas em pt-BR", () => {
    expect(formatNumber(12500)).toBe("12.500");
    expect(formatNumber(2.55, undefined, 1)).toBe("2,6");
    expect(formatDate("2026-12-01")).toBe("1 de dezembro de 2026");
  });
  it("hreflang tem o idioma principal e x-default", () => {
    expect(languageAlternates("/guia")).toEqual({
      "pt-BR": "https://hedoseo.com.br/guia",
      "x-default": "https://hedoseo.com.br/guia",
    });
  });
});
