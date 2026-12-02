import type { Metadata } from "next";
import { PasswordView } from "@/components/auth/PasswordView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "New password", robots: { index: false, follow: false } };

export default async function NewPassword({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <PasswordView lang="en" error={error} />;
}
