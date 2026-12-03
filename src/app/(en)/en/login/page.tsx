import type { Metadata } from "next";
import { LoginView } from "@/components/auth/LoginView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Log in or sign up",
  description: "Log in to your Hedoseo account or create a free one, no card needed, to save your SEO audits and compare before and after.",
  robots: { index: false, follow: true },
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
