import type { Metadata } from "next";
import { PasswordView } from "@/components/auth/PasswordView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Senha nova", robots: { index: false, follow: false } };

export default async function NovaSenha({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return <PasswordView lang="pt" error={erro} />;
}
