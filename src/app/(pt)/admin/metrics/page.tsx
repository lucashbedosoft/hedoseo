import { notFound, redirect } from "next/navigation";
import { isAdminEmail } from "@/lib/metrics/compute";
import { loadMetrics, type Metrics } from "@/lib/metrics/load";
import { getCurrentUser } from "@/lib/supabase/server";
import { MetricsView } from "./view";

export const dynamic = "force-dynamic";

/** Painel privado: só os e-mails de ADMIN_EMAILS entram; para o resto a página não existe. */
export default async function AdminMetrics() {
  const { user } = await getCurrentUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent("/admin/metrics")}`);
  if (!isAdminEmail(user.email)) notFound();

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
