import { AppShell } from "../_components/app-shell";
import { ProjectRegisterForm } from "../_components/project-register-form";
import { humanizeSystemStatus, InfoPill, MetricCard, Section, toneFromSystemStatus } from "../_components/ui";
import { getWorkspace } from "../_lib/control-plane";
import { requireSession } from "../_lib/session";

export default async function WorkspacePage() {
  await requireSession();
  const payload = await getWorkspace();

  return (
    <AppShell
      currentPath="/workspace"
      eyebrow="Workspace"
      title="Workspace operations and coordination"
      subtitle="Use this surface to understand operator presence, project volume, queue posture, and how policy applies across the active delivery workspace."
    >
      <div className="grid items-start gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <Section title="Workspace heartbeat" description="High-level workspace shape from the control plane.">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Projects" value={String(payload.workspace.projectCount)} detail="Tracked project roots visible to the control plane." />
            <MetricCard label="Runs" value={String(payload.workspace.runCount)} detail="Historical and in-flight runs across the workspace." />
            <MetricCard label="Approvals" value={String(payload.workspace.approvalCount)} detail="Approval records still attached to operator workflows." />
            <MetricCard label="Queue" value={String(payload.workspace.queue.running)} detail="Currently running executions in the workspace queue." />
          </div>
        </Section>

        <Section title="Register existing project" description="Bring an already-existing project under AI-Agent control without recreating it.">
          <ProjectRegisterForm />
        </Section>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Section title="Workspace members" description="A lightweight view of active or recent operators.">
          <div className="grid gap-3">
            {payload.members.map((member) => (
              <article key={member.name} className="rounded-[1.3rem] border border-[var(--line)] bg-[var(--mist)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="text-lg font-semibold">{member.name}</h4>
                  <InfoPill>{member.presence}</InfoPill>
                </div>
                <p className="mt-2 text-sm text-[var(--muted)]">{member.role}</p>
              </article>
            ))}
          </div>
        </Section>

        <Section title="Policy posture" description="These principles should stay visible when the workspace scales to more projects and operators.">
          <div className="grid gap-3">
            {payload.policies.map((policy) => (
              <article key={policy} className="rounded-[1.3rem] border border-[var(--line)] bg-[var(--sand)] p-4 text-sm leading-6 text-[var(--muted)]">
                {policy}
              </article>
            ))}
          </div>
        </Section>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Section
          title="Sync and health surface"
          description="V6 moves metadata into a Postgres-backed control plane while keeping project files on disk."
          aside={<InfoPill tone={payload.syncStatus.databaseAvailable ? "accent" : "light"}>{payload.syncStatus.state}</InfoPill>}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <MetricCard
              label="Database"
              value={humanizeSystemStatus(payload.platformHealth.database.status)}
              detail={`Mode: ${payload.platformHealth.database.mode}`}
              tone={toneFromSystemStatus(payload.platformHealth.database.status) === "success" ? "success" : "warn"}
            />
            <MetricCard
              label="Redis cache"
              value={humanizeSystemStatus(payload.platformHealth.cache.status)}
              detail={
                payload.platformHealth.cache.lastError ||
                payload.platformHealth.cache.url ||
                "Redis cache is not connected in this workspace yet."
              }
              tone={
                toneFromSystemStatus(payload.platformHealth.cache.status) === "success"
                  ? "success"
                  : payload.platformHealth.cache.status === "not_configured"
                    ? "accent"
                    : "warn"
              }
            />
            <MetricCard
              label="Filesystem"
              value={humanizeSystemStatus(payload.platformHealth.filesystem.status)}
              detail="Briefs, final outputs, snapshots, and memory remain visible on disk."
              tone={toneFromSystemStatus(payload.platformHealth.filesystem.status) === "success" ? "success" : "warn"}
            />
            <MetricCard
              label="Object storage"
              value={humanizeSystemStatus(payload.platformHealth.objectStorage.status)}
              detail={
                payload.platformHealth.objectStorage.publicBaseUrl ||
                payload.platformHealth.objectStorage.root ||
                "Artifact mirror endpoint is not connected yet."
              }
              tone={
                toneFromSystemStatus(payload.platformHealth.objectStorage.status) === "success"
                  ? "success"
                  : payload.platformHealth.objectStorage.status === "not_configured"
                    ? "accent"
                    : "warn"
              }
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <InfoPill>{payload.syncStatus.lastMetadataSyncAt || "Metadata sync pending"}</InfoPill>
            <InfoPill>{payload.syncStatus.lastObjectSyncAt || "Object sync pending"}</InfoPill>
            <InfoPill>{payload.syncStatus.lastCachePingAt || "Cache ping pending"}</InfoPill>
            <InfoPill>{payload.syncStatus.lastRunObserved || "No run observed yet"}</InfoPill>
            <InfoPill>{payload.syncStatus.mode}</InfoPill>
          </div>
        </Section>

        <Section title="Workspace timeline" description="A shared runtime story across create, update, run, restore, and approval activity.">
          <div className="space-y-3">
            {payload.timeline.map((item) => (
              <article key={`${item.time}-${item.event}`} className="grid gap-2 rounded-[1.2rem] border border-[var(--line)] bg-[var(--mist)] p-4 md:grid-cols-[72px_1fr]">
                <span className="font-['Courier_New',monospace] text-sm font-semibold text-[var(--accent-ink)]">{item.time}</span>
                <p className="text-sm leading-6 text-[var(--muted)]">{item.event}</p>
              </article>
            ))}
          </div>
        </Section>
      </div>
    </AppShell>
  );
}
