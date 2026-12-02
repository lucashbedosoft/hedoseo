import type { Metadata } from "next";
import { LoginView } from "@/components/auth/LoginView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Log in or sign up", robots: { index: false, follow: true } };

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; info?: string; email?: string; mode?: string }>;
}) {
  return <LoginView lang="en" params={await searchParams} />;
}
