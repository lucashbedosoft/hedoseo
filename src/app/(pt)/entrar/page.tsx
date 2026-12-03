import type { Metadata } from "next";
import { LoginView } from "@/components/auth/LoginView";
import { languageAlternates } from "@/lib/i18n";
import { ogBase } from "@/lib/og";

export const dynamic = "force-dynamic";

/*
 * Indexável, com canonical sem parâmetros: quem procura "hedoseo login" acha a página, e as variantes
 * (?next=, ?modo=, ?erro=) contam como a mesma. Com noindex, o Lighthouse dava SEO 63 aqui.
 */
export const metadata: Metadata = {
  title: "Entrar ou criar conta",
  description:
    "Entre na sua conta da Hedoseo ou crie uma conta grátis, sem cartão, para salvar as auditorias do seu site e comparar o antes e o depois.",
  alternates: { canonical: "/entrar", languages: languageAlternates("/entrar") },
  openGraph: { ...ogBase("pt"), url: "/entrar", title: "Entrar ou criar conta | Hedoseo" },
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
