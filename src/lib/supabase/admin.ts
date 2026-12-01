import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente com a service role key: ignora RLS. Usar só em rotas de servidor
 * que não agem em nome de um usuário (reauditoria semanal).
 */
export function createSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Chave nova (sb_secret_...) ou a antiga "service_role": as duas funcionam.
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY são obrigatórias");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
