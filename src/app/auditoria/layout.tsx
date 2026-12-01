import type { Metadata } from "next";
import "@/components/hedo/hedo.css";
import "@/components/hedo/app.css";
import { SiteFoot, SiteTop } from "@/components/hedo/chrome";
import { hedoFonts } from "@/components/hedo/fonts";
import { getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Auditoria de SEO grátis: analise o SEO do seu site",
  description:
    "Cole o endereço do seu site e veja em segundos os erros de SEO técnico: indexação, títulos, links quebrados, velocidade, HTTPS e dados estruturados.",
  alternates: { canonical: "/auditoria" },
  openGraph: { url: "/auditoria", title: "Auditoria de SEO grátis | Hedoseo" },
};

export default async function AuditoriaLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getCurrentUser();
  return (
    <div className={hedoFonts}>
      <div className="hp app-shell">
        <SiteTop active="auditoria" loggedIn={!!user} />
        {children}
        <SiteFoot />
      </div>
    </div>
  );
}
