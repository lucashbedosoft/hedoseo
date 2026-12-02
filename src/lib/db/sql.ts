import postgres from "postgres";
import { parseDatabaseUrl } from "./parse-url";

type Sql = ReturnType<typeof postgres>;
let sql: Sql | null | undefined;

/**
 * Conexão única com o Postgres (DATABASE_URL) para eventos e métricas.
 * null = sem banco configurado (desenvolvimento e testes): quem chama usa memória.
 */
export function getSql(): Sql | null {
  if (sql !== undefined) return sql;
  const url = process.env.DATABASE_URL;
  // prepare:false para funcionar atrás do pooler do Supabase (pgbouncer em modo transação)
  sql = url ? postgres({ ...parseDatabaseUrl(url), max: 3, prepare: false }) : null;
  return sql;
}
