import "server-only";
import { getCurrentUser } from "@/lib/supabase/server";
import type { SessionUser } from "./billing";

/** Usuário logado no site (cookie do Supabase), no formato que a cobrança usa. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const { user } = await getCurrentUser();
  if (!user?.email) return null;
  return { id: user.id, email: user.email };
}
