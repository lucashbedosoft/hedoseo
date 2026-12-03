import { describe, expect, it } from "vitest";
import { isSafeNext, safeNext, safeSiteUrl } from "@/lib/safe-redirect";
import { authCodeField, authErrorCode, authMessage, isAuthCode, urlAuthCode } from "@/lib/supabase/auth-errors";
import { authDestination, authHref, cleanEmail, parseMode } from "@/components/auth/paths";

const FB = "/painel";

describe("safeNext: só caminhos do próprio site", () => {
  it.each([
    "//evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "/%2F%2Fevil.com",
    "/%2f/evil.com",
    "/%5Cevil.com",
    "/%5cevil.com",
    "/%252F%252Fevil.com",
    "https://evil.com",
    "http:/evil.com",
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,oi",
    "evil.com",
    "painel",
    " /painel",
    "/\t/evil.com",
    "/%09/evil.com",
    "/\n/evil.com",
    "/painel%0d%0aSet-Cookie:x=1",
    "/%E0%A4%A",
    "",
    "/" + "a".repeat(3000),
  ])("recusa %j", (bad) => {
    expect(safeNext(bad, FB)).toBe(FB);
    expect(isSafeNext(bad)).toBe(false);
  });

  it.each(["/painel?x=1", "/en/dashboard", "/painel", "/", "/auditoria?url=https%3A%2F%2Fexemplo.com.br%2F", "/painel/sites/123#historico"])(
    "aceita %j",
    (good) => {
      expect(safeNext(good, FB)).toBe(good);
      expect(isSafeNext(good)).toBe(true);
    },
  );

  it("qualquer coisa que não é texto cai no padrão", () => {
    expect(safeNext(null, FB)).toBe(FB);
    expect(safeNext(undefined, FB)).toBe(FB);
    expect(safeNext(["/painel"], FB)).toBe(FB);
    expect(safeNext(42, FB)).toBe(FB);
  });
});

describe("safeSiteUrl: o site auditado (?url=)", () => {
  it("aceita domínio puro e URL http(s)", () => {
    expect(safeSiteUrl("exemplo.com.br")).toBe("https://exemplo.com.br/");
    expect(safeSiteUrl("  https://www.exemplo.com/pagina?x=1 ")).toBe("https://www.exemplo.com/pagina?x=1");
    expect(safeSiteUrl("http://exemplo.com")).toBe("http://exemplo.com/");
  });
  it.each(["javascript:alert(1)", "ftp://exemplo.com", "localhost", "exemplo", "https://user:senha@exemplo.com", "exem plo.com", "", null, 3])(
    "recusa %j",
    (bad) => expect(safeSiteUrl(bad)).toBeNull(),
  );
});

describe("authDestination: para onde ir depois de entrar ou criar a conta", () => {
  it("sem nada, vai ao painel do idioma", () => {
    expect(authDestination("pt", undefined, undefined)).toBe("/painel");
    expect(authDestination("en", "", "")).toBe("/en/dashboard");
  });
  it("next seguro vence", () => {
    expect(authDestination("pt", "/painel/sites/9", null)).toBe("/painel/sites/9");
    expect(authDestination("en", "/en/pricing?cycle=annual", null)).toBe("/en/pricing?cycle=annual");
  });
  it("next perigoso é ignorado", () => {
    expect(authDestination("pt", "/\\evil.com", null)).toBe("/painel");
    expect(authDestination("en", "//evil.com", null)).toBe("/en/dashboard");
  });
  it("com ?url=, volta para a auditoria do site (no lugar do painel puro)", () => {
    expect(authDestination("pt", undefined, "exemplo.com.br")).toBe("/auditoria?url=https%3A%2F%2Fexemplo.com.br%2F");
    expect(authDestination("pt", "/painel", "exemplo.com.br")).toBe("/auditoria?url=https%3A%2F%2Fexemplo.com.br%2F");
    expect(authDestination("en", "/en/dashboard", "https://site.com")).toBe("/en/audit?url=https%3A%2F%2Fsite.com%2F");
    // next específico continua valendo
    expect(authDestination("pt", "/precos", "exemplo.com.br")).toBe("/precos");
    // url inválida não muda nada
    expect(authDestination("pt", undefined, "javascript:alert(1)")).toBe("/painel");
  });
  it("o destino sempre passa no safeNext", () => {
    for (const d of [authDestination("pt", undefined, "exemplo.com.br"), authDestination("en", undefined, "https://a.com/x?y=1")])
      expect(isSafeNext(d)).toBe(true);
  });
});

describe("abas e links do login", () => {
  it("?modo=criar e ?mode=signup abrem Criar conta; valor estranho abre Entrar", () => {
    expect(parseMode("criar")).toBe("criar");
    expect(parseMode("signup")).toBe("criar");
    expect(parseMode("SIGNUP")).toBe("criar");
    expect(parseMode("senha")).toBe("senha");
    expect(parseMode("reset")).toBe("senha");
    expect(parseMode("<script>")).toBe("entrar");
    expect(parseMode(undefined)).toBe("entrar");
  });
  it("links entre abas guardam next, url e e-mail", () => {
    expect(authHref("pt", "criar", { next: "/precos", url: "https://a.com/", email: "x@y.com" })).toBe(
      "/entrar?modo=criar&next=%2Fprecos&url=https%3A%2F%2Fa.com%2F&email=x%40y.com",
    );
    expect(authHref("en", "senha", {})).toBe("/en/login?mode=reset");
    expect(authHref("en", "entrar", {})).toBe("/en/login");
  });
  it("e-mail da URL só preenche o campo se for texto comum", () => {
    expect(cleanEmail(" voce@exemplo.com ")).toBe("voce@exemplo.com");
    expect(cleanEmail("<img src=x>@a.com")).toBe("");
    expect(cleanEmail("a".repeat(300))).toBe("");
  });
});

describe("mensagens só por código", () => {
  it("código desconhecido não vira mensagem", () => {
    expect(authMessage("Sua conta foi bloqueada, ligue para 0800", "pt")).toBeNull();
    expect(authMessage("__proto__", "pt")).toBeNull();
    expect(authMessage("toString", "en")).toBeNull();
    expect(isAuthCode("constructor")).toBe(false);
  });
  it("todo código tem texto em português e em inglês", () => {
    for (const c of ["invalid_credentials", "reset_sent", "confirm_email", "link_expired", "password_short", "unavailable"]) {
      expect(authMessage(c, "pt")).toBeTruthy();
      expect(authMessage(c, "en")).toBeTruthy();
      expect(authMessage(c, "pt")).not.toBe(authMessage(c, "en"));
    }
  });
  it("pela URL só passam os códigos que o próprio site manda assim", () => {
    expect(urlAuthCode("link_expired")).toBe("link_expired");
    expect(urlAuthCode("oauth_failed")).toBe("oauth_failed");
    expect(urlAuthCode("reset_sent")).toBeNull();
    expect(urlAuthCode("invalid_credentials")).toBeNull();
    expect(urlAuthCode("Texto livre")).toBeNull();
    expect(urlAuthCode(undefined)).toBeNull();
  });
  it("erros do Supabase viram código, e o código diz a que campo se refere", () => {
    expect(authErrorCode({ code: "invalid_credentials" })).toBe("invalid_credentials");
    expect(authErrorCode({ message: "Something odd" })).toBe("failed");
    expect(authErrorCode(null)).toBe("failed");
    expect(authCodeField("password_short")).toBe("password");
    expect(authCodeField("password_mismatch")).toBe("password2");
    expect(authCodeField("invalid_email")).toBe("email");
    expect(authCodeField("invalid_credentials")).toBeNull();
  });
});
