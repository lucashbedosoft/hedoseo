import { AuditInfo } from "@/components/audit/AuditInfo";
import { AuditPage } from "@/components/audit/AuditPage";
import { buildSampleReport } from "@/lib/sample-report";

export default async function Auditoria() {
  const sampleReport = await buildSampleReport("pt");
  return (
    <AuditPage lang="pt" sampleReport={sampleReport}>
      <AuditInfo lang="pt" />
    </AuditPage>
  );
}
