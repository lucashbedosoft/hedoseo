import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { DEFAULT_LOCALE } from "@/lib/i18n";
import NotFound from "./(pt)/not-found";
import "./globals.css";

// Fontes antigas, ainda usadas por partes do app. preload: false para não baixar em páginas que não as usam
// (guias, login, 404 e planos usam Fraunces e Hanken Grotesk).
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", preload: false });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk", preload: false });

/*
 * 404 de endereços que não caem em nenhum dos dois layouts raiz ((pt) e (en)).
 * Endereços em /en/... usam src/app/(en)/en/not-found.tsx; o resto cai aqui, em português.
 */
export const metadata: Metadata = { title: "Página não encontrada | Hedoseo", robots: { index: false, follow: true } };

export default function GlobalNotFound() {
  return (
    <html lang={DEFAULT_LOCALE} className={`${inter.variable} ${grotesk.variable}`}>
      <body className="font-sans">
        <NotFound />
      </body>
    </html>
  );
}
