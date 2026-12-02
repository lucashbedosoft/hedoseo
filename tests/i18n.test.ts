import { describe, expect, it } from "vitest";
import { formatDate, formatMoney, formatNumber, href, languageAlternates, languageAlternatesEn } from "../src/lib/i18n";

describe("i18n", () => {
  it("formata reais sem centavos por padrão", () => {
    expect(formatMoney(147).replace(/\s/g, " ")).toBe("R$ 147");
    expect(formatMoney(2700).replace(/\s/g, " ")).toBe("R$ 2.700");
    // em inglês: o mesmo valor em reais, mostrado em dólar
    expect(formatMoney(49, "en")).toBe("$9");
    expect(formatMoney(2700, "en")).toBe("$486");
  });
  it("formata números e datas em pt-BR", () => {
    expect(formatNumber(12500)).toBe("12.500");
    expect(formatNumber(2.55, undefined, 1)).toBe("2,6");
    expect(formatDate("2026-12-01")).toBe("1 de dezembro de 2026");
  });
  it("hreflang liga a página em português à versão em inglês, com x-default em português", () => {
    const pair = {
      "pt-BR": "https://hedoseo.com.br/guia",
      en: "https://hedoseo.com.br/en/guides",
      "x-default": "https://hedoseo.com.br/guia",
    };
    expect(languageAlternates("/guia")).toEqual(pair);
    expect(languageAlternatesEn("/en/guides")).toEqual(pair);
  });
  it("página sem tradução fica só em português", () => {
    expect(languageAlternates("/admin/metrics")).toEqual({
      "pt-BR": "https://hedoseo.com.br/admin/metrics",
      "x-default": "https://hedoseo.com.br/admin/metrics",
    });
  });
  it("rotas por idioma", () => {
    expect(href("pt", "pricing")).toBe("/precos");
    expect(href("en", "pricing")).toBe("/en/pricing");
    expect(href("en", "dashboard")).toBe("/en/dashboard");
    expect(href("en", "login")).toBe("/en/login");
  });
});
