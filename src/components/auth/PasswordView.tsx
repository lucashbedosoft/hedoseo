import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/server";
import type { Lang } from "@/lib/lang";
import { NewPasswordForm } from "./AuthForm";
import { AUTH_PATHS, authHref } from "./paths";
import { Shell } from "./ui";

const COPY = {
  pt: {
    title: <>Escolha a sua <em>senha nova.</em></>,
    sub: "Depois de salvar, você entra direto no painel.",
    skipLabel: "Pular por agora",
  },
  en: {
    title: <>Choose your <em>new password.</em></>,
    sub: "After saving, you go straight to your dashboard.",
    skipLabel: "Skip for now",
  },
} as const;

/** Aberta pelo link de "Esqueci minha senha": o callback já abriu a sessão. */
export async function PasswordView({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const p = AUTH_PATHS[lang];
  const { user } = await getCurrentUser();
  if (!user) redirect(authHref(lang, "senha", {}));

  return (
    <Shell lang={lang} altHref={AUTH_PATHS[lang === "en" ? "pt" : "en"].password}>
      <main id="conteudo" className="auth-main">
        <div className="wrap auth-single">
          <section className="auth-card" aria-labelledby="auth-title">
            <p className="eyebrow">{user.email}</p>
            <h1 id="auth-title">{t.title}</h1>
            <p className="auth-sub">{t.sub}</p>
            <NewPasswordForm lang={lang} />
            <p className="auth-alt">
              <Link href={p.dashboard}>{t.skipLabel}</Link>
            </p>
          </section>
        </div>
      </main>
    </Shell>
  );
}
