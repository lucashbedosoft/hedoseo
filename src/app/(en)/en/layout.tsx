import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { LOCALES } from "@/lib/i18n";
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
    default: "Free SEO and GEO audit in seconds | Hedoseo",
    template: "%s | Hedoseo",
  },
  description:
    "Paste your URL and see in seconds what keeps your site out of Google and out of ChatGPT, Perplexity and Gemini answers, with the fix ready to paste.",
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: LOCALES.en.ogLocale,
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Hedoseo: what holds your site back on Google, and the fix" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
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
