import type { Metadata } from "next";
import { PasswordView } from "@/components/auth/PasswordView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "New password", robots: { index: false, follow: false } };

export default async function NewPassword() {
  return <PasswordView lang="en" />;
}
