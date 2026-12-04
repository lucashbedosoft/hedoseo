import { AuditInfo } from "@/components/audit/AuditInfo";
import { AuditPage } from "@/components/audit/AuditPage";
import { buildSampleReport } from "@/lib/sample-report";

export default async function Audit() {
  const sampleReport = await buildSampleReport("en");
  return (
    <AuditPage lang="en" sampleReport={sampleReport}>
      <AuditInfo lang="en" />
    </AuditPage>
  );
}
