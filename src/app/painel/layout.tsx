import type { Metadata } from "next";
import "@/components/hedo/hedo.css";
import "@/components/hedo/app.css";
import { SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { hedoFonts } from "@/components/hedo/fonts";
import { getCurrentUser } from "@/lib/supabase/server";
import { signOut } from "../entrar/actions";

export const metadata: Metadata = {
  title: "Painel — Hedoseo",
  robots: { index: false, follow: false },
};

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getCurrentUser();
  return (
    <div className={hedoFonts}>
      <div className="hp app-shell">
        <SiteTop active="painel" loggedIn={!!user} />
        <main id="conteudo" className="wrap app-main">
          {user && (
            <div className="account">
              <span>{user.email}</span>
              <form action={signOut}>
                <button type="submit">Sair</button>
              </form>
            </div>
          )}
          {children}
        </main>
        <SiteFoot />
      </div>
    </div>
  );
}
