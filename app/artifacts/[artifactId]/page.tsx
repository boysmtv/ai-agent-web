import { notFound } from "next/navigation";

import { AppShell } from "../../_components/app-shell";
import { InfoPill, Section } from "../../_components/ui";
import { getArtifactDetail } from "../../_lib/control-plane";
import { requireSession } from "../../_lib/session";

type PageProps = {
  params: {
    artifactId: string;
  };
};

export default async function ArtifactDetailPage({ params }: PageProps) {
  await requireSession();
  const detail = await getArtifactDetail(decodeURIComponent(params.artifactId));
  if (!detail) {
    notFound();
  }

  return (
    <AppShell
      currentPath="/artifacts"
      eyebrow="Artifact Detail"
      title={detail.artifact.name}
      subtitle="Inspect the file-backed evidence behind runs, project memory, briefs, and promoted snapshots."
    >
      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Section title="Artifact metadata" description="Evidence should stay tied to a concrete path, source, and project.">
          <div className="grid gap-4 md:grid-cols-2">
            <article className="rounded-[1.3rem] border border-[var(--line)] bg-[var(--sand)] p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Project</p>
              <p className="mt-2 text-lg font-semibold">{detail.artifact.project}</p>
            </article>
            <article className="rounded-[1.3rem] border border-[var(--line)] bg-[var(--sand)] p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Kind</p>
              <p className="mt-2 text-lg font-semibold">{detail.artifact.kind}</p>
            </article>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <InfoPill>{detail.artifact.source}</InfoPill>
            <InfoPill>{detail.artifact.projectId}</InfoPill>
            <InfoPill>{detail.size} bytes</InfoPill>
            {detail.storage?.status ? <InfoPill tone={detail.storage.status === "mirrored" ? "sky" : "warn"}>{detail.storage.status}</InfoPill> : null}
          </div>
          <p className="mt-4 break-all text-sm leading-6 text-[var(--muted)]">{detail.artifact.path}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {detail.downloadUrl ? (
              <a
                href={`${process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? ""}${detail.downloadUrl}`}
                className="action-button"
                target="_blank"
                rel="noreferrer"
              >
                Download artifact
              </a>
            ) : null}
            {detail.storage?.objectUri ? <InfoPill tone="violet">{detail.storage.objectUri}</InfoPill> : null}
          </div>
        </Section>

        <Section title="Artifact preview" description="Text-backed artifacts can be inspected directly without leaving the control plane.">
          <div className="max-h-[520px] overflow-auto rounded-[1.4rem] border border-[var(--line)] bg-[var(--night)] p-4 font-['Courier_New',monospace] text-xs text-white/85">
            {detail.preview ? <pre className="whitespace-pre-wrap">{detail.preview}</pre> : <p className="text-white/55">No preview available.</p>}
          </div>
        </Section>
      </div>
    </AppShell>
  );
}
