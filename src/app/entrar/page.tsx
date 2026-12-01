import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { signIn, signUp } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Entrar", robots: { index: false, follow: true } };

export default async function Entrar({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erro?: string; info?: string; email?: string }>;
}) {
  const { next = "/painel", erro, info, email } = await searchParams;
  const { user } = await getCurrentUser();
  if (user) redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/painel");

  const input =
    "w-full rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-3 outline-none focus:border-neutral-400";
  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-16 text-neutral-100">
      <div className="mx-auto max-w-sm">
        <Link href="/" className="text-sm text-neutral-400 hover:text-neutral-200">← Hedoseo</Link>
        <h1 className="mt-6 text-2xl font-semibold">Entrar ou criar conta</h1>
        <p className="mt-2 text-sm text-neutral-400">
          Com conta, suas auditorias ficam salvas, o site é reauditado toda semana e você recebe
          alerta por e-mail se algo piorar.
        </p>
        {!isSupabaseConfigured() && (
          <p className="mt-6 rounded-lg border border-amber-700 p-3 text-sm text-amber-300">
            Supabase não configurado neste ambiente. Veja docs/CONTAS.md.
          </p>
        )}
        {erro && <p className="mt-6 rounded-lg border border-red-800 p-3 text-sm text-red-300">{erro}</p>}
        {info && <p className="mt-6 rounded-lg border border-sky-800 p-3 text-sm text-sky-300">{info}</p>}
        <form className="mt-6 space-y-3">
          <input type="hidden" name="next" value={next} />
          <input name="email" type="email" required autoComplete="email" defaultValue={email} placeholder="voce@empresa.com.br" className={input} />
          <input name="password" type="password" required minLength={8} autoComplete="current-password" placeholder="Senha (mín. 8 caracteres)" className={input} />
          <div className="flex gap-2">
            <button formAction={signIn} className="flex-1 rounded-lg bg-white px-5 py-3 font-medium text-black">Entrar</button>
            <button formAction={signUp} className="flex-1 rounded-lg border border-neutral-600 px-5 py-3 font-medium">Criar conta</button>
          </div>
        </form>
      </div>
    </main>
  );
}
