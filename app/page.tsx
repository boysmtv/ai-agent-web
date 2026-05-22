import Link from "next/link";

import { AppShell } from "./_components/app-shell";
import { humanizeSystemStatus, InfoPill, MetricCard, Section, toneFromStatus, toneFromSystemStatus } from "./_components/ui";
import { getDashboardData } from "./_lib/control-plane";
import { requireSession } from "./_lib/session";

export default async function HomePage() {
  await requireSession();
  const {
    heroStats,
    projects,
    runs,
    approvals,
    runtimeSummary,
    syncStatus,
    platformHealth,
    notifications,
  } = await getDashboardData();

  const spotlightProjects = projects.slice(0, 4);
  const activeRuns = runtimeSummary.currentWork.slice(0, 4);
  const pendingApprovals = approvals.filter((item) => item.status === "Waiting").slice(0, 4);
  const importantNotifications = notifications.slice(0, 4);
  const platformStatus =
    platformHealth.database.status === "ok" &&
    platformHealth.cache.status === "ok" &&
    platformHealth.objectStorage.status === "ok"
      ? "Healthy"
      : "Needs attention";

  return (
    <AppShell
      currentPath="/"
      eyebrow="Dashboard"
      title="A lighter operator summary"
      subtitle="Start from projects. Use the dashboard only for active work, waiting approvals, and platform health."
    >
      <div className="grid items-start gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <Section
          title="Workspace heartbeat"
          description="A compact summary of project volume, active work, and approval pressure."
          aside={<InfoPill tone="sky">Operator summary</InfoPill>}
        >
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            {heroStats.map((item, index) => (
              <MetricCard
                key={item.label}
                {...item}
                tone={(["sky", "success", "violet", "warn"] as const)[index % 4]}
              />
            ))}
          </div>
        </Section>

        <Section title="Platform health" description="Keep infrastructure detail short on the dashboard. Open project or run pages for deeper diagnostics.">
          <div className="grid gap-4 sm:grid-cols-2">
            <MetricCard label="Platform" value={platformStatus} detail={syncStatus.state} tone={platformStatus === "Healthy" ? "success" : "warn"} />
            <MetricCard label="Storage mode" value={syncStatus.mode} detail={syncStatus.detail} tone="violet" />
            <MetricCard
              label="Database"
              value={humanizeSystemStatus(platformHealth.database.status)}
              detail={platformHealth.database.mode}
              tone={toneFromSystemStatus(platformHealth.database.status) === "success" ? "success" : "warn"}
            />
            <MetricCard
              label="Cache and object mirror"
              value={`${humanizeSystemStatus(platformHealth.cache.status)} / ${humanizeSystemStatus(platformHealth.objectStorage.status)}`}
              detail={
                platformHealth.cache.status === "ok"
                  ? "Redis and object storage are available for runtime support."
                  : "One or more runtime dependencies are not connected in this environment yet."
              }
              tone={platformHealth.cache.status === "ok" && platformHealth.objectStorage.status === "ok" ? "success" : "warn"}
            />
          </div>
        </Section>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <Section
          title="Recent projects"
          description="Open a project when you need its briefs, versions, runs, artifacts, and code."
        >
          <div className="grid gap-4">
            {spotlightProjects.map((project) => (
              <article key={project.id} className="app-card-muted p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{project.category}</p>
                    <h4 className="mt-2 text-xl font-semibold">{project.name}</h4>
                  </div>
                  <InfoPill tone={toneFromStatus(project.status)}>{project.status}</InfoPill>
                </div>
                <p className="mt-3 text-sm leading-6 text-[var(--muted)]">{project.summary}</p>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  <div className="rounded-[1rem] border border-[var(--line)] bg-white/80 px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">Active version</p>
                    <p className="mt-2 text-base font-semibold">{project.version}</p>
                  </div>
                  <div className="rounded-[1rem] border border-[var(--line)] bg-white/80 px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">Readiness</p>
                    <p className="mt-2 text-base font-semibold">{project.readinessState ?? "Draft intake"}</p>
                  </div>
                  <div className="rounded-[1rem] border border-[var(--line)] bg-white/80 px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">Stack</p>
                    <p className="mt-2 text-base font-semibold">{project.stackLabel ?? project.stackId ?? "--"}</p>
                  </div>
                </div>
                <Link href={`/projects/${project.id}`} className="action-button mt-4">
                  Open project detail
                </Link>
              </article>
            ))}
          </div>
        </Section>

        <Section
          title="Current work"
          description="Only the work that needs operator attention should be visible here."
        >
          <div className="grid gap-4">
            <article className="app-card-sand p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Running and queued</p>
              <div className="mt-3 space-y-2">
                {activeRuns.map((run) => (
                  <div key={run.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[1rem] border border-[var(--line)] bg-white/80 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium">{run.name}</p>
                      <p className="mt-1 text-[var(--muted)]">{run.phase}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <InfoPill tone="sky">{run.status}</InfoPill>
                      <Link href={`/runs/${run.id}`} className="secondary-button">
                        Open live status
                      </Link>
                    </div>
                  </div>
                ))}
                {activeRuns.length === 0 ? (
                  <p className="text-sm text-[var(--muted)]">No queued or running work right now.</p>
                ) : null}
              </div>
            </article>

            <article className="app-card-muted p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Next actions</p>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[var(--muted)]">
                {runtimeSummary.nextActions.slice(0, 4).map((action) => (
                  <li key={action}>• {action}</li>
                ))}
              </ul>
            </article>

            <div className="flex flex-wrap gap-3">
              <Link href="/runs" className="action-button">
                Open runs
              </Link>
              <Link href="/projects" className="secondary-button">
                Open projects
              </Link>
              <Link href="/approvals" className="secondary-button">
                Open approvals
              </Link>
            </div>
          </div>
        </Section>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Section title="Pending approvals" description="Keep governance visible, but move the full decision detail into the approval page.">
          <div className="grid gap-3">
            {pendingApprovals.length ? (
              pendingApprovals.map((approval) => (
                <article key={approval.id} className="app-card-muted p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{approval.approvalType ?? "approval"}</p>
                      <h4 className="mt-2 text-lg font-semibold">{approval.title}</h4>
                      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{approval.changeSummary ?? approval.reason}</p>
                    </div>
                    <InfoPill tone={toneFromStatus(approval.status)}>{approval.status}</InfoPill>
                  </div>
                  <Link href={`/approvals/${approval.id}`} className="secondary-button mt-4 inline-flex">
                    Open approval
                  </Link>
                </article>
              ))
            ) : (
              <p className="text-sm text-[var(--muted)]">No pending approvals are waiting right now.</p>
            )}
          </div>
        </Section>

        <Section title="Recent activity" description="Keep only the most important operator-facing activity on the dashboard.">
          <div className="grid gap-3">
            {importantNotifications.length ? (
              importantNotifications.map((item) => (
                <article key={item.id} className="app-card-muted p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{item.detail}</p>
                    </div>
                    <InfoPill tone={item.severity === "warn" ? "warn" : item.severity === "error" ? "danger" : "success"}>
                      {item.status}
                    </InfoPill>
                  </div>
                </article>
              ))
            ) : (
              <p className="text-sm text-[var(--muted)]">No recent activity needs operator attention.</p>
            )}
          </div>
        </Section>
      </div>
    </AppShell>
  );
}
