import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { ogBase } from "@/lib/og";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "../../globals.css";

// Fontes antigas, ainda usadas por partes do app. preload: false para não baixar em páginas que não as usam
// (guias, login, 404 e planos usam Fraunces e Hanken Grotesk).
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", preload: false });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk", preload: false });

/** Layout raiz das páginas em inglês (<html lang="en">). As em português usam src/app/(pt)/layout.tsx. */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Free SEO audit and SEO tool | Hedoseo",
    template: "%s | Hedoseo",
  },
  description:
    "Check your site's SEO for free: Hedoseo finds the technical issues, explains the impact of each one and gives you the fix, ready to paste.",
  applicationName: SITE_NAME,
  openGraph: ogBase("en"),
  // sem `images`: o Next copia a og:image de cada página para o twitter:image (ver src/lib/og.ts)
  twitter: { card: "summary_large_image" },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "48x48" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export default function EnglishRootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${grotesk.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
