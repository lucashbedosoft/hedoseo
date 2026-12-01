import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk" });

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
    locale: "pt_BR",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Hedoseo, auditoria de SEO" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  icons: { icon: "/favicon.svg", apple: "/apple-touch-icon.png" },
  // Bing Webmaster Tools (a verificação lê a home, mas a tag em todas as páginas não atrapalha)
  verification: { other: { "msvalidate.01": "E6A411826C3AD0BF5C0C2AC55B10F351" } },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${grotesk.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
