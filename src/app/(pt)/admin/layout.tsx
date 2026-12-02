import type { Metadata } from "next";
import "@/components/hedo/hedo.css";
import "@/components/hedo/app.css";
import { SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { hedoFonts } from "@/components/hedo/fonts";

export const metadata: Metadata = {
  title: "Métricas — Hedoseo",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={hedoFonts}>
      <div className="hp app-shell">
        <SiteTop active={null} loggedIn />
        <main id="conteudo" className="wrap app-main">
          {children}
        </main>
        <SiteFoot />
      </div>
    </div>
  );
}
