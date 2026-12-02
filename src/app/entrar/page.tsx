import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { forgotPassword, signIn, signUp } from "./actions";
import { Arrow, Check, Notice, Shell } from "./ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Entrar ou criar conta", robots: { index: false, follow: true } };

type Mode = "entrar" | "criar" | "senha";

const COPY: Record<Mode, { title: React.ReactNode; button: string }> = {
  entrar: { title: <>Bem-vindo <em>de volta.</em></>, button: "Entrar" },
  criar: { title: <>Crie sua conta <em>grátis.</em></>, button: "Criar conta" },
  senha: { title: <>Crie uma <em>senha nova.</em></>, button: "Enviar link" },
};

export default async function Entrar({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erro?: string; info?: string; email?: string; modo?: string }>;
}) {
  const { next: rawNext = "/painel", erro, info, email, modo } = await searchParams;
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/painel";
  const { user } = await getCurrentUser();
  if (user) redirect(next);

  const mode: Mode = modo === "criar" || modo === "senha" ? modo : "entrar";
  const href = (m: Mode) => {
    const q = new URLSearchParams({ next });
    if (m !== "entrar") q.set("modo", m);
    if (email) q.set("email", email);
    return `/entrar?${q}`;
  };
  const action = mode === "criar" ? signUp : mode === "senha" ? forgotPassword : signIn;

  return (
    <Shell>
      <main id="conteudo" className="auth-main">
        <div className="wrap auth-grid">
          <section className="auth-intro" aria-labelledby="auth-pitch">
            <p className="eyebrow">Sua conta Hedoseo</p>
            <h2 id="auth-pitch">
              O SEO do seu site, <em>sempre de olho.</em>
            </h2>
            <ul className="perks">
              <li>
                <Check />
                <span>
                  <strong>Auditorias salvas</strong> para comparar o antes e o depois.
                </span>
              </li>
              <li>
                <Check />
                <span>
                  <strong>Reauditoria toda semana</strong> nos planos pagos, com alerta por e-mail quando algo piora.
                </span>
              </li>
              <li>
                <Check />
                <span>
                  <strong>Grátis para começar.</strong> Sem cartão.
                </span>
              </li>
            </ul>
          </section>

          <section className="auth-card" aria-labelledby="auth-title">
            {mode !== "senha" ? (
              <nav className="auth-tabs" aria-label="Entrar ou criar conta">
                <Link href={href("entrar")} aria-current={mode === "entrar" ? "page" : undefined} replace>
                  Entrar
                </Link>
                <Link href={href("criar")} aria-current={mode === "criar" ? "page" : undefined} replace>
                  Criar conta
                </Link>
              </nav>
            ) : (
              <Link className="auth-back" href={href("entrar")}>
                ← Voltar para entrar
              </Link>
            )}

            <h1 id="auth-title">{COPY[mode].title}</h1>
            {mode === "senha" && (
              <p className="auth-sub">Digite o e-mail da sua conta. Mandamos um link para você criar uma senha nova.</p>
            )}

            {!isSupabaseConfigured() && <Notice erro="Login indisponível neste ambiente." />}
            <Notice erro={erro} info={info} />

            <form action={action} className="auth-form">
              <input type="hidden" name="next" value={next} />
              <label className="field">
                <span className="vlabel">E-mail</span>
                <input name="email" type="email" required autoComplete="email" defaultValue={email} placeholder="voce@empresa.com.br" />
              </label>
              {mode !== "senha" && (
                <label className="field">
                  <span className="vlabel">Senha</span>
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={mode === "criar" ? 8 : undefined}
                    autoComplete={mode === "criar" ? "new-password" : "current-password"}
                    placeholder={mode === "criar" ? "Pelo menos 8 caracteres" : "Sua senha"}
                  />
                </label>
              )}
              <button className="btn btn-solid" type="submit">
                {COPY[mode].button} <Arrow />
              </button>
            </form>

            <p className="auth-alt">
              {mode === "entrar" && (
                <>
                  <Link href={href("senha")}>Esqueci minha senha</Link>
                  <span aria-hidden="true">·</span>
                  <Link href={href("criar")}>Ainda não tenho conta</Link>
                </>
              )}
              {mode === "criar" && (
                <>
                  Já tem conta? <Link href={href("entrar")}>Entrar</Link>
                </>
              )}
              {mode === "senha" && (
                <>
                  Lembrou? <Link href={href("entrar")}>Entrar</Link>
                </>
              )}
            </p>
          </section>
        </div>
      </main>
    </Shell>
  );
}
