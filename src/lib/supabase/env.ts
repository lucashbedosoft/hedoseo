/**
 * Variáveis do Supabase. Sem elas o app continua funcionando como antes
 * (auditoria anônima), só sem login e sem histórico.
 */
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Chave nova do Supabase (sb_publishable_...) ou a antiga "anon": as duas funcionam.
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return supabaseEnv() !== null;
}
