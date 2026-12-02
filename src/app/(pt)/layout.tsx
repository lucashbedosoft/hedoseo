import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "../globals.css";

// Fontes antigas, ainda usadas por partes do app. preload: false para não baixar em páginas que não as usam
// (guias, login, 404 e planos usam Fraunces e Hanken Grotesk).
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", preload: false });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Auditoria de SEO grátis e ferramenta de SEO | Hedoseo",
    template: "%s | Hedoseo",
  },
  description:
    "Analise o SEO do seu site grátis: a Hedoseo encontra erros técnicos, mostra quanto você perde em R$ e entrega a correção pronta para colar.",
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: LOCALES[DEFAULT_LOCALE].ogLocale,
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Hedoseo: o que trava seu site no Google, e a correção pronta" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "48x48" },
    ],
    apple: "/apple-touch-icon.png",
  },
  // Bing Webmaster Tools (a verificação lê a home, mas a tag em todas as páginas não atrapalha)
  verification: { other: { "msvalidate.01": "E6A411826C3AD0BF5C0C2AC55B10F351" } },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={DEFAULT_LOCALE} className={`${inter.variable} ${grotesk.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
