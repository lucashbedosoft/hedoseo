import "@/components/hedo/hedo.css";
import "@/components/hedo/app.css";
import { SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { hedoFonts } from "@/components/hedo/fonts";
import { href } from "@/lib/i18n";
import type { Lang } from "@/lib/lang";
import { getCurrentUser } from "@/lib/supabase/server";
import { signOut } from "@/components/auth/actions";

/** Moldura do painel (/painel e /en/dashboard): cabeçalho, conta e rodapé. */
export async function DashboardShell({ children, lang }: { children: React.ReactNode; lang: Lang }) {
  const { user } = await getCurrentUser();
  return (
    <div className={hedoFonts}>
      <div className="hp app-shell">
        <SiteTop active="painel" loggedIn={!!user} lang={lang} altHref={href(lang === "en" ? "pt" : "en", "dashboard")} />
        <main id="conteudo" className="wrap app-main">
          {user && (
            <div className="account">
              <span>{user.email}</span>
              <form action={signOut}>
                <input type="hidden" name="lang" value={lang} />
                <button type="submit">{lang === "en" ? "Log out" : "Sair"}</button>
              </form>
            </div>
          )}
          {children}
        </main>
        <SiteFoot lang={lang} altHref={href(lang === "en" ? "pt" : "en", "dashboard")} />
      </div>
    </div>
  );
}
