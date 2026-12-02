import type { Metadata } from "next";
import { LoginView } from "@/components/auth/LoginView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Entrar ou criar conta", robots: { index: false, follow: true } };

export default async function Entrar({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; erro?: string; info?: string; email?: string; modo?: string }>;
}) {
  const { next, erro, info, email, modo } = await searchParams;
  return <LoginView lang="pt" params={{ next, error: erro, info, email, mode: modo }} />;
}
