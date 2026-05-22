import { AppShell } from "../_components/app-shell";
import { RunsBrowser } from "../_components/runs-browser";
import { InfoPill, Section } from "../_components/ui";
import { getRunnerHealth, getRuns } from "../_lib/control-plane";
import { requireSession } from "../_lib/session";

export default async function RunsPage() {
  await requireSession();
  const [runs, runnerHealth] = await Promise.all([getRuns(), getRunnerHealth()]);
  const activeCount = runnerHealth?.activeCount ?? runs.filter((run) => run.status === "Running").length;
  const queuedCount = runnerHealth?.queuedCount ?? runs.filter((run) => run.status === "Queued").length;

  return (
    <AppShell
      currentPath="/runs"
      eyebrow="Runs"
      title="Run execution center"
      subtitle="Track queued, active, failed, and completed AI-Agent executions from one control-plane surface."
    >
      <div className="grid gap-6">
        <Section
          title="Live run queue"
          description="Open live status and logs for each execution, then inspect phase, validation evidence, and linked artifacts from the run detail."
          aside={
            <div className="flex flex-wrap gap-2">
              <InfoPill tone={activeCount ? "sky" : "light"}>{activeCount} active</InfoPill>
              <InfoPill tone={queuedCount ? "warn" : "light"}>{queuedCount} queued</InfoPill>
            </div>
          }
        >
          <RunsBrowser runs={runs} />
        </Section>
      </div>
    </AppShell>
  );
}
