import type { Metadata } from "next";
import "@/components/hedo/hedo.css";
import "@/components/hedo/app.css";
import "./admin.css";
import { SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { hedoFonts } from "@/components/hedo/fonts";
import { requireAdmin } from "@/lib/admin";

export const metadata: Metadata = {
  title: "Admin — Hedoseo",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { email } = await requireAdmin();
  return (
    <div className={hedoFonts}>
      <div className="hp app-shell">
        <SiteTop active={null} loggedIn />
        <main id="conteudo" className="wrap app-main adm">
          <div className="account">
            <span>Admin · {email}</span>
          </div>
          {children}
        </main>
        <SiteFoot />
      </div>
    </div>
  );
}
