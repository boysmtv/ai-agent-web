import { AppShell } from "../_components/app-shell";
import { ArtifactBrowser } from "../_components/artifact-browser";
import { InfoPill, Section } from "../_components/ui";
import { getArtifacts } from "../_lib/control-plane";
import { requireSession } from "../_lib/session";

export default async function ArtifactsPage() {
  await requireSession();
  const artifacts = await getArtifacts();

  return (
    <AppShell
      currentPath="/artifacts"
      eyebrow="Artifacts"
      title="Artifact explorer and evidence trail"
      subtitle="Inspect the file-backed outputs that make workflow history, memory, and version lineage auditable."
    >
      <Section
        title="Tracked artifacts"
        description="Artifacts should stay attached to projects and runs so operators can inspect what the runtime actually produced."
        aside={<InfoPill tone="accent">File-backed evidence</InfoPill>}
      >
        <ArtifactBrowser artifacts={artifacts} />
      </Section>
    </AppShell>
  );
}
