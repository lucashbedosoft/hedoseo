import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/supabase/server";
import { signOut } from "../entrar/actions";

export const metadata: Metadata = {
  title: "Painel — Hedoseo",
  robots: { index: false, follow: false },
};

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getCurrentUser();
  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-10 text-neutral-100">
      <div className="mx-auto max-w-4xl">
        <header className="flex items-center justify-between border-b border-neutral-800 pb-4">
          <Link href="/painel" className="text-lg font-semibold">Hedoseo</Link>
          <div className="flex items-center gap-4 text-sm text-neutral-400">
            <Link href="/auditoria" className="hover:text-neutral-200">Auditoria completa</Link>
            <Link href="/precos" className="hover:text-neutral-200">Planos</Link>
            <span className="hidden sm:inline">{user?.email}</span>
            <form action={signOut}><button className="hover:text-neutral-200">Sair</button></form>
          </div>
        </header>
        {children}
      </div>
    </main>
  );
}
