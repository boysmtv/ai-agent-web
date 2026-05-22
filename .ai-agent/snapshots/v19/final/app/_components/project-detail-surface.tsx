import Link from "next/link";

import type { ProjectRecord, RunRecord, VersionRecord, ArtifactRecord } from "../_data/platform";
import type { AuditRecord, BriefRecord, DeliveryEvidenceRecord, ProjectStructurePayload } from "../_lib/control-plane";
import { AuditTrail } from "./audit-trail";
import { ArtifactBrowser } from "./artifact-browser";
import { BriefStudio } from "./brief-studio";
import { AppShell } from "./app-shell";
import { ProjectStructureViewer } from "./project-structure-viewer";
import { ProjectVersionHistory } from "./project-version-history";
import { InfoPill, Section, TabLink, toneFromStatus } from "./ui";

type ProjectDetailSurfaceProps = {
  project: ProjectRecord;
  versions: VersionRecord[];
  artifacts: ArtifactRecord[];
  briefs: BriefRecord[];
  auditEntries: AuditRecord[];
  runs: RunRecord[];
  deliveryEvidence: DeliveryEvidenceRecord[];
  structure: ProjectStructurePayload | null;
  activeTab?: string;
};

const VALID_TABS = ["overview", "briefs", "versions", "runs", "artifacts", "code", "audit"] as const;

export function ProjectDetailSurface({
  project,
  versions,
  artifacts,
  briefs,
  auditEntries,
  runs,
  deliveryEvidence,
  structure,
  activeTab,
}: ProjectDetailSurfaceProps) {
  const tab = VALID_TABS.includes((activeTab ?? "overview") as (typeof VALID_TABS)[number])
    ? (activeTab ?? "overview")
    : "overview";

  const relatedVersions = versions.filter((item) => item.projectId === project.id || item.project === project.name);
  const relatedRuns = runs.filter((item) => {
    const projectDir = item.projectDir ?? "";
    if (project.path && projectDir.includes(project.path)) {
      return true;
    }
    return projectDir.includes(`/${project.id}`);
  });
  const latestBrief = briefs[0] ?? null;
  const activeRun =
    relatedRuns.find((item) => item.status === "Running" || item.status === "Queued") ??
    relatedRuns[0] ??
    null;
  const currentStatusSummary = activeRun
    ? `AI-Agent is ${activeRun.status.toLowerCase()} this project through ${activeRun.workflow}.`
    : latestBrief?.status === "published" && project.pipelineRequired !== false
      ? "The approved brief is published and ready to run."
      : latestBrief?.status === "approved"
        ? "The brief is approved and waiting to be published."
        : latestBrief?.status === "ready_for_review"
          ? "The project is waiting for reviewer approval."
          : project.pipelineRequired === false
            ? "This project is currently operating in discussion-first mode."
            : "The project is still shaping its next delivery brief.";
  const nextRequiredAction = activeRun
    ? "Open the run detail and monitor logs until the run is completed."
    : latestBrief?.status === "draft"
      ? "Refine the draft brief, then submit it for review."
      : latestBrief?.status === "ready_for_review"
        ? "A reviewer should approve or reject the current brief."
        : latestBrief?.status === "approved" && project.pipelineRequired === false
          ? "Publish the approved brief to freeze the discussion outcome in the same project."
          : latestBrief?.status === "approved"
            ? "Publish the approved brief, then run the pipeline from Brief Studio."
            : latestBrief?.status === "published" && project.pipelineRequired === false
              ? "Create the next brief only when this discussion should evolve into delivery."
              : latestBrief?.status === "published"
                ? "Run the published brief to start the next delivery cycle."
                : relatedVersions.length
                  ? "Review the latest project version or create the next brief when new scope is ready."
                  : "Start from the same project by writing the next brief instead of creating a new project.";

  const baseHref = `/projects/${project.id}`;
  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "briefs", label: "Briefs" },
    { id: "versions", label: "Versions" },
    { id: "runs", label: "Runs" },
    { id: "artifacts", label: "Artifacts" },
    { id: "code", label: "Code" },
    { id: "audit", label: "Audit" },
  ];

  return (
    <AppShell
      currentPath="/projects"
      eyebrow="Project Detail"
      title={project.name}
      subtitle="Open only the section you need: overview, briefs, versions, runs, artifacts, code, or audit."
    >
      <Section
        title="Project summary"
        description={project.summary}
        aside={<InfoPill tone={toneFromStatus(project.status)}>{project.status}</InfoPill>}
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <article className="app-card-sand p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Owner</p>
            <p className="mt-2 text-lg font-semibold">{project.owner}</p>
          </article>
          <article className="app-card-sand p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Active Project Version</p>
            <p className="mt-2 text-lg font-semibold">{project.version}</p>
          </article>
          <article className="app-card-sand p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Readiness</p>
            <p className="mt-2 text-lg font-semibold">{project.readinessState ?? "Draft intake"}</p>
          </article>
          <article className="app-card-sand p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Stack</p>
            <p className="mt-2 text-lg font-semibold">{project.stackLabel ?? project.stackId ?? "--"}</p>
          </article>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {tabs.map((item) => (
            <TabLink
              key={item.id}
              href={item.id === "overview" ? baseHref : `${baseHref}?tab=${item.id}`}
              label={item.label}
              active={tab === item.id}
            />
          ))}
        </div>
      </Section>

      {tab === "overview" ? (
        <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <div className="grid gap-6">
            <Section title="Current project status" description="Keep the current project position explicit before you touch any brief, approval, or run action.">
              <article className="app-card p-4">
                <p className="text-lg font-semibold text-[var(--ink)]">{currentStatusSummary}</p>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">Next required action: {nextRequiredAction}</p>
              </article>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Current brief</p>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                    {latestBrief
                      ? `${latestBrief.name} is ${latestBrief.status.replace(/_/g, " ")} and targets ${latestBrief.targetVersion}.`
                      : "No brief has been created for this project yet."}
                  </p>
                </article>
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Current AI-Agent run</p>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                    {activeRun
                      ? `${activeRun.name} is ${activeRun.status} in phase ${activeRun.phase}.`
                      : "There is no queued or running AI-Agent execution for this project yet."}
                  </p>
                  {activeRun ? (
                    <Link href={`/runs/${activeRun.id}`} className="secondary-button mt-4 inline-flex">
                      Open live status and logs
                    </Link>
                  ) : null}
                </article>
              </div>
            </Section>

            <Section title="Project intake and readiness" description="Keep intake visible, but avoid scattering the project across too many small cards.">
              <div className="grid gap-4 md:grid-cols-2">
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Workspace</p>
                  <p className="mt-2 text-lg font-semibold">{project.workspace ?? "Shared Delivery Workspace"}</p>
                </article>
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Reviewer</p>
                  <p className="mt-2 text-lg font-semibold">{project.reviewer ?? "Reviewer"}</p>
                </article>
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Primary goal</p>
                  <p className="mt-2 text-lg font-semibold">{project.primaryGoal ?? "--"}</p>
                </article>
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Expected artifact</p>
                  <p className="mt-2 text-lg font-semibold">{project.expectedArtifact ?? "--"}</p>
                </article>
              </div>
              {project.initialBriefSummary ? (
                <article className="mt-4 app-card p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Initial brief summary</p>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{project.initialBriefSummary}</p>
                </article>
              ) : null}
              {project.capabilities?.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {project.capabilities.map((capability) => (
                    <InfoPill key={capability} tone="sky">{capability}</InfoPill>
                  ))}
                </div>
              ) : null}
            </Section>
          </div>

          <div className="grid gap-6">
            <Section title="Recent delivery evidence" description="Show only the latest proof on overview. Open the artifacts tab for the full feed.">
              <div className="grid gap-4">
                {deliveryEvidence.length ? (
                  deliveryEvidence.slice(0, 3).map((item) => (
                    <article key={item.id} className="app-card-muted p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{item.kind}</p>
                          <h4 className="mt-2 text-lg font-semibold">{item.title}</h4>
                        </div>
                        <InfoPill tone={toneFromStatus(item.status)}>{item.status}</InfoPill>
                      </div>
                      <p className="mt-3 text-sm leading-6 text-[var(--muted)]">{item.summary}</p>
                    </article>
                  ))
                ) : (
                  <p className="text-sm text-[var(--muted)]">No runtime delivery evidence is attached to this project yet.</p>
                )}
              </div>
            </Section>

            <Section title="Technical metadata" description="Keep filesystem paths and internal metadata available, but hidden from the main operator scan by default.">
              <details className="rounded-[1.2rem] border border-[var(--line)] bg-[var(--sand)] p-4">
                <summary className="cursor-pointer text-sm font-semibold text-[var(--ink)]">Show project roots and internal signals</summary>
                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  <article className="app-card-muted p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Project Root</p>
                    <p className="mt-2 break-all text-sm font-medium text-[var(--ink)]">{project.path ?? "--"}</p>
                  </article>
                  <article className="app-card-muted p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Brief Root</p>
                    <p className="mt-2 break-all text-sm font-medium text-[var(--ink)]">{project.briefRoot ?? "--"}</p>
                  </article>
                  <article className="app-card-muted p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Final Root</p>
                    <p className="mt-2 break-all text-sm font-medium text-[var(--ink)]">{project.finalRoot ?? "--"}</p>
                  </article>
                </div>
                {project.memorySignals?.length ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {project.memorySignals.map((signal) => (
                      <InfoPill key={signal} tone="violet">{signal}</InfoPill>
                    ))}
                  </div>
                ) : null}
              </details>
            </Section>
          </div>
        </div>
      ) : null}

      {tab === "briefs" ? (
        <div className="mt-6 grid gap-6">
          <Section title="Brief studio" description="This is the main project surface for writing, reviewing, publishing, and running the next brief.">
            <BriefStudio projectId={project.id} projectPath={project.path ?? `project/${project.id}`} briefs={briefs} />
          </Section>
        </div>
      ) : null}

      {tab === "versions" ? (
        <div className="mt-6 grid gap-6">
          <Section title="Project version history" description="Each brief should lead to the next project version and snapshot lineage.">
            <ProjectVersionHistory versions={relatedVersions} />
          </Section>
        </div>
      ) : null}

      {tab === "runs" ? (
        <div className="mt-6 grid gap-6">
          <Section title="Project run history" description="Runs should be readable here without mixing them into the project overview.">
            <div className="grid gap-3">
              {relatedRuns.length ? (
                relatedRuns.map((run) => (
                  <article key={run.id} className="app-card-muted p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{run.workflow}</p>
                        <h4 className="mt-2 text-lg font-semibold">{run.name}</h4>
                      </div>
                      <InfoPill tone={toneFromStatus(run.status)}>{run.status}</InfoPill>
                    </div>
                    <div className="mt-3 grid gap-2 text-sm text-[var(--muted)] md:grid-cols-3">
                      <p>Phase: {run.phase}</p>
                      <p>Started: {run.startedAt}</p>
                      <p>Owner: {run.owner}</p>
                    </div>
                    <Link href={`/runs/${run.id}`} className="secondary-button mt-4 inline-flex">
                      Open live status and logs
                    </Link>
                  </article>
                ))
              ) : (
                <p className="text-sm text-[var(--muted)]">No run history attached to this project yet.</p>
              )}
            </div>
          </Section>
        </div>
      ) : null}

      {tab === "artifacts" ? (
        <div className="mt-6 grid gap-6">
          <Section title="Runtime delivery evidence" description="Project-type output proof belongs here, not in the overview.">
            <div className="grid gap-4 xl:grid-cols-2">
              {deliveryEvidence.length ? (
                deliveryEvidence.map((item) => (
                  <article key={item.id} className="app-card-muted p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{item.kind}</p>
                        <h4 className="mt-2 text-lg font-semibold">{item.title}</h4>
                      </div>
                      <InfoPill tone={toneFromStatus(item.status)}>{item.status}</InfoPill>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-[var(--muted)]">{item.summary}</p>
                    {item.url ? <p className="mt-3 break-all text-sm font-medium text-[var(--ink)]">URL: {item.url}</p> : null}
                    {item.path ? <p className="mt-2 break-all text-sm text-[var(--muted)]">Path: {item.path}</p> : null}
                    {item.ports.length ? <p className="mt-2 text-sm text-[var(--muted)]">Ports: {item.ports.join(", ")}</p> : null}
                    {item.downloadUrl ? (
                      <a href={item.downloadUrl} className="action-button mt-4 inline-flex" target="_blank" rel="noreferrer">
                        Download output
                      </a>
                    ) : null}
                  </article>
                ))
              ) : (
                <p className="text-sm text-[var(--muted)]">No runtime delivery evidence is attached to this project yet.</p>
              )}
            </div>
          </Section>

          <Section title="Artifact feed" description="Generated evidence remains attached to the project for audit and replay.">
            <ArtifactBrowser artifacts={artifacts} />
          </Section>
        </div>
      ) : null}

      {tab === "code" ? (
        <div className="mt-6 grid gap-6">
          <Section title="Project structure and code view" description="Read-only project inspection belongs in its own space so it does not overload the project overview.">
            <ProjectStructureViewer projectId={project.id} initialStructure={structure} />
          </Section>
        </div>
      ) : null}

      {tab === "audit" ? (
        <div className="mt-6 grid gap-6">
          <Section title="Audit trail" description="Project creation, brief changes, run launches, restores, and queue actions stay attributable here.">
            <AuditTrail entries={auditEntries} />
          </Section>
        </div>
      ) : null}
    </AppShell>
  );
}
