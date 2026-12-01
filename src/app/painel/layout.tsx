import type { Metadata } from "next";

/** Área interna (futuro painel do assinante). Hoje é a página provisória que mostra o relatório completo. */
export const metadata: Metadata = {
  title: "Painel — Hedoseo",
  robots: { index: false, follow: false },
};

export default function PainelLayout({ children }: { children: React.ReactNode }) {
  return children;
}
