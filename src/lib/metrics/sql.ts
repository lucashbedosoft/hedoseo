import "server-only";
import postgres from "postgres";
import { parseDatabaseUrl } from "@/lib/db/parse-url";

type Sql = ReturnType<typeof postgres>;
let sql: Sql | null = null;

/** Conexão do painel de métricas e do registro de eventos. null = sem DATABASE_URL (dev). */
export function metricsSql(): Sql | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  // prepare:false para funcionar atrás do pooler do Supabase (igual ao store de assinatura)
  sql ??= postgres({ ...parseDatabaseUrl(url), max: 2, prepare: false, connect_timeout: 5 });
  return sql;
}
