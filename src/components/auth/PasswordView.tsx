import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/server";
import type { Lang } from "@/lib/lang";
import { updatePassword } from "./actions";
import { Arrow, Notice, Shell } from "./ui";

const COPY = {
  pt: {
    reset: "/entrar?modo=senha",
    skip: "/painel",
    alt: "/en/login/password",
    title: <>Escolha a sua <em>senha nova.</em></>,
    pw: "Senha nova",
    pwPh: "Pelo menos 8 caracteres",
    pw2: "Repita a senha",
    save: "Salvar e entrar",
    skipLabel: "Pular por agora",
  },
  en: {
    reset: "/en/login?mode=reset",
    skip: "/en/dashboard",
    alt: "/entrar/senha",
    title: <>Choose your <em>new password.</em></>,
    pw: "New password",
    pwPh: "At least 8 characters",
    pw2: "Repeat the password",
    save: "Save and log in",
    skipLabel: "Skip for now",
  },
} as const;

/** Aberta pelo link de "Esqueci minha senha": o callback já abriu a sessão. */
export async function PasswordView({ lang, error }: { lang: Lang; error?: string }) {
  const t = COPY[lang];
  const { user } = await getCurrentUser();
  if (!user) redirect(t.reset);

  return (
    <Shell lang={lang} altHref={t.alt}>
      <main id="conteudo" className="auth-main">
        <div className="wrap auth-single">
          <section className="auth-card" aria-labelledby="auth-title">
            <p className="eyebrow">{user.email}</p>
            <h1 id="auth-title">{t.title}</h1>
            <Notice erro={error} />
            <form action={updatePassword} className="auth-form">
              <input type="hidden" name="lang" value={lang} />
              <label className="field">
                <span className="vlabel">{t.pw}</span>
                <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder={t.pwPh} />
              </label>
              <label className="field">
                <span className="vlabel">{t.pw2}</span>
                <input name="password2" type="password" required minLength={8} autoComplete="new-password" />
              </label>
              <button className="btn btn-solid" type="submit">
                {t.save} <Arrow />
              </button>
            </form>
            <p className="auth-alt">
              <Link href={t.skip}>{t.skipLabel}</Link>
            </p>
          </section>
        </div>
      </main>
    </Shell>
  );
}
