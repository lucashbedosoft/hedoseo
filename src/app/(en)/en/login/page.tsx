import type { Metadata } from "next";
import { LoginView } from "@/components/auth/LoginView";
import { languageAlternatesEn } from "@/lib/i18n";
import { ogBase } from "@/lib/og";

export const dynamic = "force-dynamic";

// Indexable, with a canonical without query parameters (see src/app/(pt)/entrar/page.tsx).
export const metadata: Metadata = {
  title: "Log in or sign up",
  description:
    "Log in to Hedoseo or create a free account, no card needed, to save your site's audits and compare the before and after.",
  alternates: { canonical: "/en/login", languages: languageAlternatesEn("/en/login") },
  openGraph: { ...ogBase("en"), url: "/en/login", title: "Log in or sign up | Hedoseo" },
};

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; erro?: string; email?: string; mode?: string; modo?: string; url?: string }>;
}) {
  const { next, error, erro, email, mode, modo, url } = await searchParams;
  // ?mode= is the English name; ?modo= also works (link made for the Portuguese page).
  return <LoginView lang="en" params={{ next, error: error ?? erro, email, mode: mode ?? modo, url }} />;
}
