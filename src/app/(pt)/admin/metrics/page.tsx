import { notFound, redirect } from "next/navigation";
import { isAdminEmail } from "@/lib/metrics/compute";
import { loadMetrics, type Metrics } from "@/lib/metrics/load";
import { getCurrentUser } from "@/lib/supabase/server";
import { MetricsView } from "./view";

export const dynamic = "force-dynamic";

/** Painel privado: só os e-mails de ADMIN_EMAILS, já confirmados, entram; para o resto a página não existe. */
export default async function AdminMetrics() {
  const { supabase, user } = await getCurrentUser();
  if (!supabase || !user) redirect(`/entrar?next=${encodeURIComponent("/admin/metrics")}`);
  if (!isAdminEmail(user.email)) notFound();
  // O e-mail precisa estar confirmado de verdade (getUser vai ao servidor de login; o token sozinho não diz isso)
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email_confirmed_at || data.user.id !== user.id) notFound();

  let m: Metrics | null = null;
  let error: string | null = null;
  try {
    m = await loadMetrics();
  } catch (err) {
    console.error("[admin/metrics] falhou", err);
    error = err instanceof Error ? err.message : String(err);
  }

  return <MetricsView m={m} error={error} />;
}
