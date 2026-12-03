import type { Metadata } from "next";
import { LoginView } from "@/components/auth/LoginView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Entrar ou criar conta",
  description: "Entre na sua conta Hedoseo ou crie uma grátis, sem cartão, para salvar as auditorias de SEO e comparar o antes e o depois.",
  robots: { index: false, follow: true },
};

export default async function Entrar({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erro?: string; error?: string; email?: string; modo?: string; mode?: string; url?: string }>;
}) {
  const { next, erro, error, email, modo, mode, url } = await searchParams;
  // ?modo= é o nome em português; ?mode= também vale (link feito para a versão em inglês).
  return <LoginView lang="pt" params={{ next, error: erro ?? error, email, mode: modo ?? mode, url }} />;
}
