import { SiteView } from "@/components/dashboard/SiteView";

export const dynamic = "force-dynamic";

export default async function SitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SiteView id={id} lang="en" />;
}
