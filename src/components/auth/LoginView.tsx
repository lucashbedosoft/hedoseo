import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { urlAuthCode } from "@/lib/supabase/auth-errors";
import { safeNext, safeSiteUrl } from "@/lib/safe-redirect";
import type { Lang } from "@/lib/lang";
import { AuthForm } from "./AuthForm";
import { authDestination, authHref, cleanEmail, googleLoginEnabled, parseMode, type Mode } from "./paths";
import { Check, Shell } from "./ui";

const COPY = {
  pt: {
    eyebrow: "Sua conta Hedoseo",
    pitch: <>O SEO técnico do seu site, <em>num lugar só.</em></>,
    perks: [
      [<strong key="s">Auditorias salvas</strong>, " para comparar o antes e o depois."],
      [<strong key="s">Reauditoria toda semana</strong>, " nos planos pagos, com alerta por e-mail quando algo piora."],
      [<strong key="s">Grátis para começar.</strong>, " Sem cartão."],
    ],
    tabs: "Entrar ou criar conta",
    login: "Entrar",
    signup: "Criar conta",
    back: "Voltar para entrar",
    forgot: "Esqueci minha senha",
    noAccount: "Ainda não tenho conta",
    hasAccount: "Já tem conta?",
    remembered: "Lembrou?",
  },
  en: {
    eyebrow: "Your Hedoseo account",
    pitch: <>Your site&apos;s technical SEO, <em>in one place.</em></>,
    perks: [
      [<strong key="s">Saved audits</strong>, " to compare before and after."],
      [<strong key="s">Weekly re-audits</strong>, " on paid plans, with an email alert when something gets worse."],
      [<strong key="s">Free to start.</strong>, " No card."],
    ],
    tabs: "Log in or create an account",
    login: "Log in",
    signup: "Create account",
    back: "Back to log in",
    forgot: "Forgot password",
    noAccount: "I don't have an account",
    hasAccount: "Already have an account?",
    remembered: "Remembered it?",
  },
} as const;

/** Parâmetros da URL. Nenhum texto daqui vai para a tela sem passar por uma lista fechada. */
export type LoginParams = { next?: string; error?: string; email?: string; mode?: string; url?: string };

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v);

/**
 * Tela de login, cadastro e "esqueci a senha", em /entrar e /en/login.
 * ?modo=criar (ou ?mode=signup) abre direto "Criar conta"; ?url= leva de volta à auditoria do site depois.
 */
export async function LoginView({ lang, params }: { lang: Lang; params: LoginParams }) {
  const t = COPY[lang];
  const mode = parseMode(one(params.mode));
  const next = safeNext(one(params.next), "");
  const url = safeSiteUrl(one(params.url));
  const email = cleanEmail(one(params.email));
  const { user } = await getCurrentUser();
  if (user) redirect(authDestination(lang, next, url));

  const link = (m: Mode) => authHref(lang, m, { next, url, email });
  const other: Lang = lang === "en" ? "pt" : "en";

  return (
    <Shell lang={lang} altHref={authHref(other, mode, {})}>
      <main id="conteudo" className="auth-main">
        <div className="wrap auth-grid">
          {/* O cartão vem primeiro no HTML (h1 antes do h2); no computador o CSS põe o texto à esquerda. */}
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
                <span aria-hidden="true">←</span> {t.back}
              </Link>
            )}

            <AuthForm
              key={mode}
              lang={lang}
              mode={mode}
              next={next}
              url={url}
              email={email}
              initialCode={isSupabaseConfigured() ? urlAuthCode(one(params.error)) : "unavailable"}
              google={googleLoginEnabled()}
              permalink={link(mode)}
            />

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
        </div>
      </main>
    </Shell>
  );
}
