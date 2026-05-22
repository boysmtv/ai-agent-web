import { AppShell } from "../_components/app-shell";
import { Section } from "../_components/ui";
import { VersionLedger } from "../_components/version-ledger";
import { VersionComparePanel } from "../_components/version-compare-panel";
import { getVersions } from "../_lib/control-plane";
import { requireSession } from "../_lib/session";

export default async function VersionsPage() {
  await requireSession();
  const versions = await getVersions();

  return (
    <AppShell
      currentPath="/versions"
      eyebrow="Versions"
      title="Snapshot and rollback center"
      subtitle="One brief should map to one project version. This screen keeps project version continuity, source brief lineage, and restore intent visible."
    >
      <div className="grid gap-6">
        <Section title="Project version ledger" description="Snapshot metadata and source brief stay attached to each promoted project version.">
          <VersionLedger versions={versions} />
        </Section>
        <Section title="Project version compare" description="Operators should be able to compare two promoted project versions from the same project before restoring or evolving again.">
          <VersionComparePanel versions={versions} />
        </Section>
      </div>
    </AppShell>
  );
}
