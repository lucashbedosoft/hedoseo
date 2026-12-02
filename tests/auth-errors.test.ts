import { describe, expect, it } from "vitest";
import { authErrorEn, authErrorPt } from "@/lib/supabase/auth-errors";

describe("authErrorPt", () => {
  it("traduz pelos códigos do Supabase", () => {
    expect(authErrorPt({ code: "invalid_credentials" })).toMatch(/incorretos/);
    expect(authErrorPt({ code: "email_not_confirmed" })).toMatch(/confirmado/);
    expect(authErrorPt({ code: "email_exists" })).toMatch(/já tem conta/);
    expect(authErrorPt({ code: "weak_password" })).toMatch(/fraca/);
    expect(authErrorPt({ code: "over_email_send_rate_limit" })).toMatch(/Espere/);
  });
  it("cai para o texto em inglês quando não há código", () => {
    expect(authErrorPt({ message: "Invalid login credentials" })).toMatch(/incorretos/);
    expect(authErrorPt({ message: "User already registered" })).toMatch(/já tem conta/);
    expect(authErrorPt({ status: 429, message: "x" })).toMatch(/Espere/);
  });
  it("nunca mostra o texto cru em inglês", () => {
    expect(authErrorPt({ message: "Something odd happened" })).not.toMatch(/odd/);
  });
});

describe("senha repetida", () => {
  it("não vira 'senha fraca' (a mensagem do Supabase também tem 'password should')", () => {
    const e = { code: "same_password", status: 422, message: "New password should be different from the old password." };
    expect(authErrorPt(e)).toMatch(/diferente da atual/);
    expect(authErrorEn(e)).toMatch(/different from the current/);
    expect(authErrorPt({ code: "weak_password", message: "Password should be at least 6 characters." })).toMatch(/Senha fraca/);
  });
});
