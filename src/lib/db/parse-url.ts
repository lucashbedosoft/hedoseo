/**
 * Lê o endereço do Postgres (DATABASE_URL) aceitando os erros mais comuns ao copiar do Supabase:
 * - a senha ainda entre colchetes, como no modelo `[YOUR-PASSWORD]`;
 * - senha com símbolos (@ # / ? :) sem codificar, que quebram o parser padrão de URL.
 * A senha é tudo entre o primeiro ":" depois do usuário e o ÚLTIMO "@".
 */
export interface DbConnection {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl: "require" | false;
}

export function parseDatabaseUrl(raw: string): DbConnection {
  const url = raw.trim().replace(/^["']|["']$/g, "");
  const m = url.match(/^postgres(?:ql)?:\/\/([^:@/]+)(?::([\s\S]*))?@([^@/?#:]+)(?::(\d+))?(?:\/([^?#]*))?(?:\?(.*))?$/);
  if (!m) throw new Error("DATABASE_URL em formato inválido (esperado postgresql://usuario:senha@host:porta/banco)");
  const [, user, rawPass = "", host, port, db, query = ""] = m;
  let password = rawPass.replace(/^\[([\s\S]*)\]$/, "$1");
  try {
    password = decodeURIComponent(password);
  } catch {
    // senha com "%" que não é codificação: usa como está
  }
  const sslMode = new URLSearchParams(query).get("sslmode");
  const local = /^(localhost|127\.0\.0\.1|::1)$/.test(host);
  return {
    host,
    port: port ? Number(port) : 5432,
    database: db ? decodeURIComponent(db) : "postgres",
    username: decodeURIComponent(user),
    password,
    ssl: sslMode === "disable" || (local && !sslMode) ? false : "require",
  };
}
