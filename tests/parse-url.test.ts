import { describe, expect, it } from "vitest";
import { parseDatabaseUrl } from "@/lib/db/parse-url";

const HOST = "aws-0-sa-east-1.pooler.supabase.com";

describe("parseDatabaseUrl", () => {
  it("lê o endereço do pooler do Supabase", () => {
    expect(parseDatabaseUrl(`postgresql://postgres.abc:Senha123@${HOST}:6543/postgres`)).toEqual({
      host: HOST, port: 6543, database: "postgres", username: "postgres.abc", password: "Senha123", ssl: "require",
    });
  });
  it("tira os colchetes do modelo [YOUR-PASSWORD]", () => {
    expect(parseDatabaseUrl(`postgresql://postgres.abc:[Senha123]@${HOST}:6543/postgres`).password).toBe("Senha123");
  });
  it("aceita senha com símbolos sem codificar", () => {
    const c = parseDatabaseUrl(`postgresql://postgres.abc:a@b#c/d?e:f@${HOST}:6543/postgres`);
    expect(c).toMatchObject({ host: HOST, port: 6543, password: "a@b#c/d?e:f" });
  });
  it("decodifica senha já codificada e ignora espaços e aspas", () => {
    expect(parseDatabaseUrl(` "postgres://u:p%40ss@${HOST}:5432/db?sslmode=require" `)).toMatchObject({ password: "p@ss", database: "db" });
  });
  it("localhost sem ssl", () => {
    expect(parseDatabaseUrl("postgres://postgres@localhost:5499/postgres")).toMatchObject({ ssl: false, password: "" });
  });
  it("recusa lixo", () => {
    expect(() => parseDatabaseUrl("postgres.abc")).toThrow(/formato/);
  });
});
