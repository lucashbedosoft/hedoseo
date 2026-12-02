import "server-only";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getCurrentUser } from "@/lib/supabase/server";

/** E-mails com acesso ao /admin (ADMIN_EMAILS, separados por vírgula). */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return !!email && adminEmails().includes(email.toLowerCase());
}

/**
 * Garante que quem está logado é admin. Para qualquer outra pessoa a página não existe (404),
 * para não revelar que o /admin está lá. Em desenvolvimento sem Supabase, libera (não há login).
 */
export async function requireAdmin(): Promise<{ email: string }> {
  if (!isSupabaseConfigured()) {
    if (process.env.NODE_ENV !== "production") return { email: "dev@localhost" };
    notFound();
  }
  const { user } = await getCurrentUser();
  if (!user?.email || !isAdminEmail(user.email)) notFound();
  return { email: user.email };
}
