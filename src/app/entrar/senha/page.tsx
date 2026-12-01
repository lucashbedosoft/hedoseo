import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/server";
import { updatePassword } from "../actions";
import { Arrow, Notice, Shell } from "../ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Senha nova", robots: { index: false, follow: false } };

/** Aberta pelo link de "Esqueci minha senha": o callback já abriu a sessão. */
export default async function NovaSenha({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const { user } = await getCurrentUser();
  if (!user) redirect("/entrar?modo=senha");

  return (
    <Shell>
      <main id="conteudo" className="auth-main">
        <div className="wrap auth-single">
          <section className="auth-card" aria-labelledby="auth-title">
            <p className="eyebrow">{user.email}</p>
            <h1 id="auth-title">
              Escolha a sua <em>senha nova.</em>
            </h1>
            <Notice erro={erro} />
            <form action={updatePassword} className="auth-form">
              <label className="field">
                <span className="vlabel">Senha nova</span>
                <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Pelo menos 8 caracteres" />
              </label>
              <label className="field">
                <span className="vlabel">Repita a senha</span>
                <input name="password2" type="password" required minLength={8} autoComplete="new-password" />
              </label>
              <button className="btn btn-solid" type="submit">
                Salvar e entrar <Arrow />
              </button>
            </form>
            <p className="auth-alt">
              <Link href="/painel">Pular por agora</Link>
            </p>
          </section>
        </div>
      </main>
    </Shell>
  );
}
