import type { Metadata } from "next";
import { SharedReportView } from "@/components/report/SharedReportView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared report",
  robots: { index: false, follow: false },
};

export default async function SharedReportEnPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <SharedReportView token={token} lang="en" />;
}
