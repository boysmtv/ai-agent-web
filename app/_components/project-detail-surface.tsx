import Link from "next/link";

import type { ProjectRecord, RunRecord, VersionRecord, ArtifactRecord } from "../_data/platform";
import type {
  AuditRecord,
  BriefRecord,
  DeliveryEvidenceRecord,
  ProjectChangeSummaryPayload,
  ProjectContextPayload,
  ProjectStructurePayload,
  RunnerHealthPayload,
} from "../_lib/control-plane";
import { AuditTrail } from "./audit-trail";
import { ArtifactBrowser } from "./artifact-browser";
import { BriefStudio } from "./brief-studio";
import { AppShell } from "./app-shell";
import { ProjectMemoryControls } from "./project-memory-controls";
import { ProjectRunPanel } from "./project-run-panel";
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
  projectContext: ProjectContextPayload | null;
  changeSummary: ProjectChangeSummaryPayload | null;
  runnerHealth: RunnerHealthPayload | null;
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
  projectContext,
  changeSummary,
  runnerHealth,
  activeTab,
}: ProjectDetailSurfaceProps) {
  const tab = VALID_TABS.includes((activeTab ?? "overview") as (typeof VALID_TABS)[number])
    ? (activeTab ?? "overview")
    : "overview";

  const relatedVersions = versions.filter((item) => item.projectId === project.id || item.project === project.name);
  const relatedRuns = runs.filter((item) => {
    if (item.projectId === project.id) {
      return true;
    }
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
  const snapshotSummary = projectContext?.snapshotSummary ?? null;
  const impactAnalysis = changeSummary?.impactAnalysis ?? null;
  const projectProfile = (projectContext?.projectProfile ?? {}) as {
    build_commands?: unknown;
    run_commands?: unknown;
    readiness_level?: unknown;
    validation_mode?: unknown;
    required_modules?: unknown;
  };
  const intelligence = (projectContext?.intelligence ?? {}) as {
    architecture?: { top_level_modules?: unknown; signals?: unknown };
    dependencies?: { fan_out_hotspots?: unknown; sample_files?: unknown };
    module_graph?: { cluster_signals?: unknown };
    hotspots?: unknown;
    blast_radius?: unknown;
  };
  const architectureSignals = Array.isArray(intelligence.architecture?.signals)
    ? intelligence.architecture?.signals.map((item) => String(item))
    : [];
  const topLevelModules = Array.isArray(intelligence.architecture?.top_level_modules)
    ? intelligence.architecture?.top_level_modules.map((item) => String(item))
    : [];
  const hotspotEntries = Array.isArray(intelligence.hotspots)
    ? intelligence.hotspots as Array<Record<string, unknown>>
    : [];
  const blastRadiusEntries = Array.isArray(intelligence.blast_radius)
    ? intelligence.blast_radius as Array<Record<string, unknown>>
    : [];
  const fanOutHotspots = Array.isArray(intelligence.dependencies?.fan_out_hotspots)
    ? intelligence.dependencies?.fan_out_hotspots as Array<[string, number]>
    : [];
  const sampleFiles = Array.isArray(intelligence.dependencies?.sample_files)
    ? intelligence.dependencies?.sample_files.map((item) => String(item))
    : [];
  const clusterSignals = Array.isArray(intelligence.module_graph?.cluster_signals)
    ? intelligence.module_graph?.cluster_signals.map((item) => String(item))
    : [];
  const requiredModules = Array.isArray(projectProfile.required_modules)
    ? projectProfile.required_modules.map((item) => String(item))
    : [];
  const buildCommands = Array.isArray(projectProfile.build_commands)
    ? projectProfile.build_commands.map((item) => String(item))
    : [];
  const runCommands = Array.isArray(projectProfile.run_commands)
    ? projectProfile.run_commands.map((item) => String(item))
    : [];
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

            <Section
              title="Run execution and queue"
              description="Launch pipeline work from the project itself, while keeping queue pressure and governance visible before the run starts."
            >
              <ProjectRunPanel
                projectId={project.id}
                projectDir={project.path ?? ""}
                stackId={project.stackId ?? ""}
                briefs={briefs}
                initialRunnerHealth={runnerHealth}
              />
            </Section>

            <Section
              title="Project context and memory sync"
              description="This panel exposes the current AI_AGENT_CORE understanding of the registered codebase and lets operators refresh it from the web."
            >
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Detected stack</p>
                  <p className="mt-2 text-lg font-semibold">{projectContext?.effectiveStackId ?? project.stackId ?? "--"}</p>
                </article>
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Indexed features</p>
                  <p className="mt-2 text-lg font-semibold">{snapshotSummary?.features.length ?? 0}</p>
                </article>
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Changed files</p>
                  <p className="mt-2 text-lg font-semibold">{impactAnalysis?.changedFileCount ?? 0}</p>
                </article>
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Source drift</p>
                  <div className="mt-2">
                    <InfoPill tone={changeSummary?.hasChanges ? "warn" : "success"}>
                      {changeSummary?.hasChanges ? "Changes detected" : "No changes detected"}
                    </InfoPill>
                  </div>
                </article>
              </div>

              <div className="mt-4">
                <ProjectMemoryControls
                  projectId={project.id}
                  initialHasChanges={Boolean(changeSummary?.hasChanges)}
                  initialChangedCount={impactAnalysis?.changedFileCount ?? 0}
                  initialImpactedFlowCount={impactAnalysis?.impactedFlows.length ?? 0}
                />
              </div>

              {projectContext ? (
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <article className="app-card-muted p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Project context summary</p>
                    <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                      {projectContext.context || "No context summary is available yet."}
                    </p>
                  </article>
                  <article className="app-card-muted p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Tracked roots</p>
                    <div className="mt-2 grid gap-2 text-sm text-[var(--muted)]">
                      <p><span className="font-semibold text-[var(--ink)]">Project:</span> {projectContext.projectDir}</p>
                      <p><span className="font-semibold text-[var(--ink)]">Final:</span> {projectContext.finalProjectRoot}</p>
                      <p><span className="font-semibold text-[var(--ink)]">Brief:</span> {projectContext.briefPath}</p>
                    </div>
                  </article>
                </div>
              ) : (
                <p className="mt-4 text-sm text-[var(--muted)]">Project context is not available yet for this registration.</p>
              )}

              <div className="mt-4 grid gap-4 xl:grid-cols-2">
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Impact analysis</p>
                  {impactAnalysis ? (
                    <div className="mt-3 grid gap-3 text-sm text-[var(--muted)]">
                      <p>
                        <span className="font-semibold text-[var(--ink)]">Impacted flows:</span>{" "}
                        {impactAnalysis.impactedFlows.length ? impactAnalysis.impactedFlows.join(", ") : "None detected"}
                      </p>
                      <p>
                        <span className="font-semibold text-[var(--ink)]">Impacted entrypoints:</span>{" "}
                        {impactAnalysis.impactedEntrypoints.length ? impactAnalysis.impactedEntrypoints.join(", ") : "None detected"}
                      </p>
                      <p>
                        <span className="font-semibold text-[var(--ink)]">Impacted contracts:</span>{" "}
                        {impactAnalysis.impactedContracts.length ? impactAnalysis.impactedContracts.join(", ") : "None detected"}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-[var(--muted)]">No impact analysis is available yet.</p>
                  )}
                </article>
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Knowledge coverage</p>
                  {snapshotSummary ? (
                    <div className="mt-3 grid gap-3">
                      <p className="text-sm text-[var(--muted)]">
                        <span className="font-semibold text-[var(--ink)]">Flows:</span>{" "}
                        {snapshotSummary.flowNames.length ? snapshotSummary.flowNames.join(", ") : "No flow names indexed yet"}
                      </p>
                      <p className="text-sm text-[var(--muted)]">
                        <span className="font-semibold text-[var(--ink)]">Contracts:</span>{" "}
                        {snapshotSummary.contracts.length ? snapshotSummary.contracts.join(", ") : "No contracts indexed yet"}
                      </p>
                      <p className="text-sm text-[var(--muted)]">
                        <span className="font-semibold text-[var(--ink)]">Framework hints:</span>{" "}
                        {snapshotSummary.frameworkHints.length ? snapshotSummary.frameworkHints.join(", ") : "No framework hints indexed yet"}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-[var(--muted)]">Knowledge snapshot has not been loaded yet.</p>
                  )}
                </article>
              </div>

              {changeSummary?.changeSet?.changed_files?.length ? (
                <details className="mt-4 rounded-[1.2rem] border border-[var(--line)] bg-[var(--sand)] p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-[var(--ink)]">Show changed files and source fingerprints</summary>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <article className="app-card-muted p-4">
                      <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Changed files</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {changeSummary.changeSet.changed_files.slice(0, 24).map((path) => (
                          <InfoPill key={path} tone="warn">{path}</InfoPill>
                        ))}
                      </div>
                    </article>
                    <article className="app-card-muted p-4">
                      <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Fingerprint digest</p>
                      <div className="mt-3 grid gap-2 text-sm text-[var(--muted)]">
                        <p><span className="font-semibold text-[var(--ink)]">Previous:</span> {changeSummary.changeSet.previous_digest || "--"}</p>
                        <p><span className="font-semibold text-[var(--ink)]">Current:</span> {changeSummary.changeSet.current_digest || "--"}</p>
                      </div>
                    </article>
                  </div>
                </details>
              ) : null}
            </Section>

            <Section
              title="Deep analysis dashboard"
              description="Expose the registered project architecture, dependency hotspots, config/runtime contract, and likely blast radius so operators can reason about changes before they run a pipeline."
            >
              <div className="grid gap-4 xl:grid-cols-2">
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Architecture and config surface</p>
                  <div className="mt-3 grid gap-3 text-sm text-[var(--muted)]">
                    <p><span className="font-semibold text-[var(--ink)]">Top-level modules:</span> {topLevelModules.length ? topLevelModules.join(", ") : "Not indexed"}</p>
                    <p><span className="font-semibold text-[var(--ink)]">Architecture signals:</span> {architectureSignals.length ? architectureSignals.join(", ") : "None"}</p>
                    <p><span className="font-semibold text-[var(--ink)]">Required modules:</span> {requiredModules.length ? requiredModules.join(", ") : "None declared"}</p>
                    <p><span className="font-semibold text-[var(--ink)]">Readiness level:</span> {String(projectProfile.readiness_level ?? "--")}</p>
                    <p><span className="font-semibold text-[var(--ink)]">Validation mode:</span> {String(projectProfile.validation_mode ?? "--")}</p>
                  </div>
                </article>

                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Build and runtime contract</p>
                  <div className="mt-3 grid gap-3 text-sm text-[var(--muted)]">
                    <p><span className="font-semibold text-[var(--ink)]">Build commands:</span> {buildCommands.length ? buildCommands.join(" | ") : "No explicit build command"}</p>
                    <p><span className="font-semibold text-[var(--ink)]">Run commands:</span> {runCommands.length ? runCommands.join(" | ") : "No explicit run command"}</p>
                    <p><span className="font-semibold text-[var(--ink)]">Cluster signals:</span> {clusterSignals.length ? clusterSignals.join(", ") : "None"}</p>
                  </div>
                </article>
              </div>

              <div className="mt-4 grid gap-4 xl:grid-cols-2">
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Dependency hotspots</p>
                  {fanOutHotspots.length ? (
                    <div className="mt-3 grid gap-2">
                      {fanOutHotspots.slice(0, 8).map(([file, count]) => (
                        <div key={`${file}-${count}`} className="flex flex-wrap items-center justify-between gap-3 rounded-[1rem] border border-[var(--line)] bg-white px-3 py-3 text-sm">
                          <span className="font-medium text-[var(--ink)]">{file}</span>
                          <InfoPill tone="warn">{count} imports</InfoPill>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-[var(--muted)]">No dependency hotspot data is available yet.</p>
                  )}
                </article>

                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Observed sample files</p>
                  {sampleFiles.length ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {sampleFiles.slice(0, 12).map((file) => (
                        <InfoPill key={file} tone="light">{file}</InfoPill>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-[var(--muted)]">No sampled files are available yet.</p>
                  )}
                </article>
              </div>

              <div className="mt-4 grid gap-4 xl:grid-cols-2">
                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Hotspots</p>
                  {hotspotEntries.length ? (
                    <div className="mt-3 grid gap-2">
                      {hotspotEntries.slice(0, 8).map((hotspot, index) => (
                        <div key={`${String(hotspot.file ?? "hotspot")}-${index}`} className="rounded-[1rem] border border-[var(--line)] bg-white px-3 py-3 text-sm">
                          <p className="font-semibold text-[var(--ink)]">{String(hotspot.file ?? "Unknown file")}</p>
                          <p className="mt-1 text-[var(--muted)]">{String(hotspot.reason ?? "No reason recorded")}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-[var(--muted)]">No hotspot records are available yet.</p>
                  )}
                </article>

                <article className="app-card-muted p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Blast radius</p>
                  {blastRadiusEntries.length ? (
                    <div className="mt-3 grid gap-2">
                      {blastRadiusEntries.slice(0, 8).map((item, index) => (
                        <div key={`${String(item.target ?? "target")}-${index}`} className="rounded-[1rem] border border-[var(--line)] bg-white px-3 py-3 text-sm">
                          <p className="font-semibold text-[var(--ink)]">{String(item.target ?? "Unknown target")}</p>
                          <p className="mt-1 text-[var(--muted)]">
                            Dependency influence {String(item.dependency_influence ?? "--")} · risk {String(item.change_risk ?? "--")}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-[var(--muted)]">No blast-radius estimate is available yet.</p>
                  )}
                </article>
              </div>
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
