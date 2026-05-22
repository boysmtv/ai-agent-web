import { notFound } from "next/navigation";

import { AppShell } from "../../_components/app-shell";
import { RunLiveView } from "../../_components/run-live-view";
import { InfoPill } from "../../_components/ui";
import { getRunDetail } from "../../_lib/control-plane";
import { requireSession } from "../../_lib/session";

type RunDetailPageProps = {
  params: {
    runId: string;
  };
};

export default async function RunDetailPage({ params }: RunDetailPageProps) {
  await requireSession();
  const detail = await getRunDetail(params.runId);
  const run = detail.run;
  if (!run) {
    notFound();
  }

  return (
    <AppShell
      currentPath="/runs"
      eyebrow="Run detail"
      title={run.name}
      subtitle="Live execution summary, validation state, event trace, log tail, delivery evidence, and linked artifacts stay attached to this run."
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <InfoPill tone="sky">{run.status}</InfoPill>
          <InfoPill tone="light">Phase: {run.phase}</InfoPill>
          <InfoPill tone="light">Runner: {run.runnerMode ?? "historical"}</InfoPill>
        </div>
        <form action={`/api/runs/${params.runId}/retry`} method="post">
          <button type="submit" className="secondary-button">
            Retry run
          </button>
        </form>
      </div>

      <RunLiveView runId={params.runId} initialDetail={detail} />
    </AppShell>
  );
}
