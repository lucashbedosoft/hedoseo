import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Auditoria de SEO grátis: analise o SEO do seu site",
  description:
    "Cole o endereço do seu site e veja em segundos os erros de SEO técnico: indexação, títulos, links quebrados, velocidade, HTTPS e dados estruturados.",
  alternates: { canonical: "/auditoria" },
  openGraph: { url: "/auditoria", title: "Auditoria de SEO grátis | Hedoseo" },
};

export default function AuditoriaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
