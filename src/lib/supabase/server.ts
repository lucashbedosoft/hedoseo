import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { supabaseEnv } from "./env";

/** Cliente Supabase com a sessão do usuário (cookies). Respeita RLS. */
export async function createSupabaseServer() {
  const env = supabaseEnv();
  if (!env) return null;
  const cookieStore = await cookies();
  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
        } catch {
          // Chamado de um Server Component: o middleware já renova a sessão.
        }
      },
    },
  });
}

/** O que o site usa do usuário logado. */
export type CurrentUser = { id: string; email?: string };

/**
 * Usuário logado, ou null (sem Supabase configurado também retorna null).
 *
 * Usa getClaims(): o projeto assina os tokens com chave assimétrica (ES256), então o token é conferido
 * aqui mesmo com a chave pública, sem ir ao servidor de login a cada página. getUser() fazia uma
 * chamada de rede por uso, e uma página do painel chegava a fazer quatro.
 * cache(): o layout e a página da mesma requisição dividem a mesma resposta.
 */
export const getCurrentUser = cache(async () => {
  const supabase = await createSupabaseServer();
  if (!supabase) return { supabase: null, user: null as CurrentUser | null };
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const user: CurrentUser | null = claims?.sub
    ? { id: claims.sub, email: typeof claims.email === "string" ? claims.email : undefined }
    : null;
  return { supabase, user };
});
