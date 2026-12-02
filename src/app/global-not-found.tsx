import type { Metadata } from "next";
import { hedoFonts } from "@/components/hedo/fonts";
import { DEFAULT_LOCALE } from "@/lib/i18n";
import NotFound from "./(pt)/not-found";
import "./globals.css";

/*
 * 404 de endereços que não caem em nenhum dos dois layouts raiz ((pt) e (en)).
 * Endereços em /en/... usam src/app/(en)/en/not-found.tsx; o resto cai aqui, em português.
 */
export const metadata: Metadata = { title: "Página não encontrada | Hedoseo", robots: { index: false, follow: true } };

export default function GlobalNotFound() {
  return (
    <html lang={DEFAULT_LOCALE} className={hedoFonts}>
      <body className="font-sans">
        <NotFound />
      </body>
    </html>
  );
}
