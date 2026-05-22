"use client";

import { useEffect, useMemo, useState } from "react";

import type { ArtifactRecord, ProjectRecord, RunRecord, VersionRecord } from "../_data/platform";
import type {
  AuditRecord,
  BriefRecord,
  DeliveryEvidenceRecord,
  ProjectChangeSummaryPayload,
  ProjectContextPayload,
  ProjectStructurePayload,
  RunnerHealthPayload,
} from "../_lib/control-plane";
import { AppShell } from "./app-shell";
import { ProjectDetailSurface } from "./project-detail-surface";
import { InfoPill, Section } from "./ui";

type ProjectBootstrapProps = {
  projectId: string;
};

type ProjectBundle = {
  project: ProjectRecord | null;
  versions: VersionRecord[];
  artifacts: ArtifactRecord[];
  briefs: BriefRecord[];
  auditEntries: AuditRecord[];
  runs: RunRecord[];
  deliveryEvidence: DeliveryEvidenceRecord[];
  structure: ProjectStructurePayload | null;
  projectContext: ProjectContextPayload | null;
  changeSummary: ProjectChangeSummaryPayload | null;
  runnerHealth: RunnerHealthPayload | null;
};

export function ProjectBootstrap({ projectId }: ProjectBootstrapProps) {
  const [bundle, setBundle] = useState<ProjectBundle | null>(null);
  const [error, setError] = useState("");
  const baseUrl = useMemo(
    () => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "",
    [],
  );

  useEffect(() => {
    let cancelled = false;

    async function load() {
      for (let attempt = 0; attempt < 20; attempt += 1) {
        try {
          const [
            projectResponse,
            versionsResponse,
            artifactsResponse,
            briefsResponse,
            auditResponse,
            runsResponse,
            deliveryEvidenceResponse,
            structureResponse,
            contextResponse,
            changeSummaryResponse,
            runnerHealthResponse,
          ] = await Promise.all([
            fetch(`${baseUrl}/api/projects/${projectId}`, { credentials: "include", headers: { Accept: "application/json" } }),
            fetch(`${baseUrl}/api/versions`, { credentials: "include", headers: { Accept: "application/json" } }),
            fetch(`${baseUrl}/api/projects/${projectId}/artifacts`, { credentials: "include", headers: { Accept: "application/json" } }),
            fetch(`${baseUrl}/api/projects/${projectId}/briefs`, { credentials: "include", headers: { Accept: "application/json" } }),
            fetch(`${baseUrl}/api/audit?project_id=${encodeURIComponent(projectId)}`, { credentials: "include", headers: { Accept: "application/json" } }),
            fetch(`${baseUrl}/api/runs`, { credentials: "include", headers: { Accept: "application/json" } }),
            fetch(`${baseUrl}/api/projects/${projectId}/delivery-evidence`, { credentials: "include", headers: { Accept: "application/json" } }),
            fetch(`${baseUrl}/api/projects/${projectId}/structure`, { credentials: "include", headers: { Accept: "application/json" } }),
            fetch(`${baseUrl}/api/projects/${projectId}/context`, { credentials: "include", headers: { Accept: "application/json" } }),
            fetch(`${baseUrl}/api/projects/${projectId}/change-summary`, { credentials: "include", headers: { Accept: "application/json" } }),
            fetch(`${baseUrl}/api/runner/health`, { credentials: "include", headers: { Accept: "application/json" } }),
          ]);

          if (projectResponse.ok) {
            const [projectPayload, versions, artifacts, briefs, auditEntries, runs, deliveryEvidence, structure, projectContext, changeSummary, runnerHealth] = await Promise.all([
              projectResponse.json() as Promise<{ project: ProjectRecord | null }>,
              versionsResponse.json() as Promise<VersionRecord[]>,
              artifactsResponse.json() as Promise<ArtifactRecord[]>,
              briefsResponse.json() as Promise<BriefRecord[]>,
              auditResponse.json() as Promise<AuditRecord[]>,
              runsResponse.json() as Promise<RunRecord[]>,
              deliveryEvidenceResponse.json() as Promise<DeliveryEvidenceRecord[]>,
              structureResponse.json() as Promise<ProjectStructurePayload | null>,
              contextResponse.ok
                ? (contextResponse.json() as Promise<ProjectContextPayload | null>)
                : Promise.resolve(null),
              changeSummaryResponse.ok
                ? (changeSummaryResponse.json() as Promise<ProjectChangeSummaryPayload | null>)
                : Promise.resolve(null),
              runnerHealthResponse.ok
                ? (runnerHealthResponse.json() as Promise<RunnerHealthPayload | null>)
                : Promise.resolve(null),
            ]);

            if (!cancelled) {
              setBundle({
                project: projectPayload.project,
                versions,
                artifacts,
                briefs,
                auditEntries,
                runs,
                deliveryEvidence,
                structure,
                projectContext,
                changeSummary,
                runnerHealth,
              });
              setError("");
            }
            return;
          }
        } catch {
          // Retry while the project settles into the control plane index.
        }
        await new Promise((resolve) => window.setTimeout(resolve, 500));
      }

      if (!cancelled) {
        setError("Project detail is still provisioning. Refresh this page in a moment.");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [baseUrl, projectId]);

  if (bundle?.project) {
    return (
      <ProjectDetailSurface
        project={bundle.project}
        versions={bundle.versions}
        artifacts={bundle.artifacts}
        briefs={bundle.briefs}
        auditEntries={bundle.auditEntries}
        runs={bundle.runs}
        deliveryEvidence={bundle.deliveryEvidence}
        structure={bundle.structure}
        projectContext={bundle.projectContext}
        changeSummary={bundle.changeSummary}
        runnerHealth={bundle.runnerHealth}
      />
    );
  }

  return (
    <AppShell
      currentPath="/projects"
      eyebrow="Project Detail"
      title="Project bootstrap in progress"
      subtitle="The control plane is still materializing the new project detail surface."
    >
      <Section title="Provisioning" description="A new project can briefly lag behind route navigation while the control plane indexes its new brief, final root, and memory manifest.">
        <div className="grid gap-4">
          <InfoPill tone="accent">Waiting for {projectId}</InfoPill>
          <p className="text-sm leading-6 text-[var(--muted)]">
            The page will switch to the full project detail surface as soon as the control plane confirms the project record.
          </p>
          {error ? <p className="text-sm text-rose-700">{error}</p> : null}
        </div>
      </Section>
    </AppShell>
  );
}
