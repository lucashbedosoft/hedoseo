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
  let url = raw
    .trim()
    .replace(/^(export\s+)?DATABASE_URL\s*=\s*/i, "") // colou a linha inteira, com o nome da variável
    .replace(/^["'`]|["'`]$/g, "")
    .trim();
  // sem "postgresql://" na frente (copiou só a parte depois das barras)
  if (!/^[a-z]+:\/\//i.test(url)) url = `postgresql://${url.replace(/^\/+/, "")}`;
  const m = url.match(/^postgres(?:ql)?:\/\/([^:@/]+)(?::([\s\S]*))?@([^@/?#:\s]+)(?::(\d+))?(?:\/([^?#\s]*))?(?:\?(\S*))?$/i);
  if (!m) {
    // Mostra só a "forma" do valor (letras e números viram x), para achar o erro sem expor a senha
    const shape = raw.trim().slice(0, 160).replace(/[A-Za-z0-9]/g, "x");
    throw new Error(`DATABASE_URL em formato inválido (esperado postgresql://usuario:senha@host:porta/banco). Forma recebida: ${shape}`);
  }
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
