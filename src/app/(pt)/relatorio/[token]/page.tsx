import type { Metadata } from "next";
import { SharedReportView } from "@/components/report/SharedReportView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Relatório compartilhado",
  robots: { index: false, follow: false },
};

export default async function SharedReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <SharedReportView token={token} lang="pt" />;
}
