import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Lang } from "@/lib/lang";
import { forgotPassword, signIn, signUp } from "./actions";
import { Arrow, Check, Notice, Shell } from "./ui";

type Mode = "entrar" | "criar" | "senha";

const COPY = {
  pt: {
    base: "/entrar",
    dashboard: "/painel",
    alt: "/en/login",
    params: { mode: "modo", modes: { entrar: "", criar: "criar", senha: "senha" } as Record<Mode, string> },
    modes: {
      entrar: { title: <>Bem-vindo <em>de volta.</em></>, button: "Entrar" },
      criar: { title: <>Crie sua conta <em>grátis.</em></>, button: "Criar conta" },
      senha: { title: <>Crie uma <em>senha nova.</em></>, button: "Enviar link" },
    },
    eyebrow: "Sua conta Hedoseo",
    pitch: <>O SEO do seu site, <em>sempre de olho.</em></>,
    perks: [
      [<strong key="s">Auditorias salvas</strong>, " para comparar o antes e o depois."],
      [<strong key="s">Reauditoria toda semana</strong>, " nos planos pagos, com alerta por e-mail quando algo piora."],
      [<strong key="s">Grátis para começar.</strong>, " Sem cartão."],
    ],
    tabs: "Entrar ou criar conta",
    login: "Entrar",
    signup: "Criar conta",
    back: "← Voltar para entrar",
    resetSub: "Digite o e-mail da sua conta. Mandamos um link para você criar uma senha nova.",
    unavailable: "Login indisponível neste ambiente.",
    email: "E-mail",
    emailPh: "voce@empresa.com.br",
    password: "Senha",
    pwNew: "Pelo menos 8 caracteres",
    pwCur: "Sua senha",
    forgot: "Esqueci minha senha",
    noAccount: "Ainda não tenho conta",
    hasAccount: "Já tem conta?",
    remembered: "Lembrou?",
  },
  en: {
    base: "/en/login",
    dashboard: "/en/dashboard",
    alt: "/entrar",
    params: { mode: "mode", modes: { entrar: "", criar: "signup", senha: "reset" } as Record<Mode, string> },
    modes: {
      entrar: { title: <>Welcome <em>back.</em></>, button: "Log in" },
      criar: { title: <>Create your <em>free account.</em></>, button: "Create account" },
      senha: { title: <>Create a <em>new password.</em></>, button: "Send link" },
    },
    eyebrow: "Your Hedoseo account",
    pitch: <>Your site&apos;s SEO, <em>always watched.</em></>,
    perks: [
      [<strong key="s">Saved audits</strong>, " to compare before and after."],
      [<strong key="s">Weekly re-audits</strong>, " on paid plans, with an email alert when something gets worse."],
      [<strong key="s">Free to start.</strong>, " No card."],
    ],
    tabs: "Log in or create an account",
    login: "Log in",
    signup: "Create account",
    back: "← Back to log in",
    resetSub: "Enter your account email. We'll send you a link to create a new password.",
    unavailable: "Login isn't available in this environment.",
    email: "Email",
    emailPh: "you@company.com",
    password: "Password",
    pwNew: "At least 8 characters",
    pwCur: "Your password",
    forgot: "Forgot password",
    noAccount: "I don't have an account",
    hasAccount: "Already have an account?",
    remembered: "Remembered it?",
  },
} as const;

export type LoginParams = { next?: string; error?: string; info?: string; email?: string; mode?: string };

/** Tela de login e cadastro, em /entrar e /en/login. */
export async function LoginView({ lang, params }: { lang: Lang; params: LoginParams }) {
  const t = COPY[lang];
  const { next: rawNext = t.dashboard, error, info, email, mode: rawMode } = params;
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : t.dashboard;
  const { user } = await getCurrentUser();
  if (user) redirect(next);

  const mode: Mode =
    (Object.keys(t.params.modes) as Mode[]).find((m) => m !== "entrar" && t.params.modes[m] === rawMode) ?? "entrar";
  const link = (m: Mode, base: string = t.base, p = t.params) => {
    const q = new URLSearchParams({ next });
    if (m !== "entrar") q.set(p.mode, p.modes[m]);
    if (email) q.set("email", email);
    return `${base}?${q}`;
  };
  const action = mode === "criar" ? signUp : mode === "senha" ? forgotPassword : signIn;

  return (
    <Shell lang={lang} altHref={t.alt}>
      <main id="conteudo" className="auth-main">
        <div className="wrap auth-grid">
          <section className="auth-intro" aria-labelledby="auth-pitch">
            <p className="eyebrow">{t.eyebrow}</p>
            <h2 id="auth-pitch">{t.pitch}</h2>
            <ul className="perks">
              {t.perks.map((p, i) => (
                <li key={i}>
                  <Check />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="auth-card" aria-labelledby="auth-title">
            {mode !== "senha" ? (
              <nav className="auth-tabs" aria-label={t.tabs}>
                <Link href={link("entrar")} aria-current={mode === "entrar" ? "page" : undefined} replace>
                  {t.login}
                </Link>
                <Link href={link("criar")} aria-current={mode === "criar" ? "page" : undefined} replace>
                  {t.signup}
                </Link>
              </nav>
            ) : (
              <Link className="auth-back" href={link("entrar")}>
                {t.back}
              </Link>
            )}

            <h1 id="auth-title">{t.modes[mode].title}</h1>
            {mode === "senha" && <p className="auth-sub">{t.resetSub}</p>}

            {!isSupabaseConfigured() && <Notice erro={t.unavailable} />}
            <Notice erro={error} info={info} />

            <form action={action} className="auth-form">
              <input type="hidden" name="next" value={next} />
              <input type="hidden" name="lang" value={lang} />
              <label className="field">
                <span className="vlabel">{t.email}</span>
                <input name="email" type="email" required autoComplete="email" defaultValue={email} placeholder={t.emailPh} />
              </label>
              {mode !== "senha" && (
                <label className="field">
                  <span className="vlabel">{t.password}</span>
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={mode === "criar" ? 8 : undefined}
                    autoComplete={mode === "criar" ? "new-password" : "current-password"}
                    placeholder={mode === "criar" ? t.pwNew : t.pwCur}
                  />
                </label>
              )}
              <button className="btn btn-solid" type="submit">
                {t.modes[mode].button} <Arrow />
              </button>
            </form>

            <p className="auth-alt">
              {mode === "entrar" && (
                <>
                  <Link href={link("senha")}>{t.forgot}</Link>
                  <span aria-hidden="true">·</span>
                  <Link href={link("criar")}>{t.noAccount}</Link>
                </>
              )}
              {mode === "criar" && (
                <>
                  {t.hasAccount} <Link href={link("entrar")}>{t.login}</Link>
                </>
              )}
              {mode === "senha" && (
                <>
                  {t.remembered} <Link href={link("entrar")}>{t.login}</Link>
                </>
              )}
            </p>
          </section>
        </div>
      </main>
    </Shell>
  );
}
