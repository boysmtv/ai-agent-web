"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import type { RunnerHealthPayload } from "../_lib/control-plane";
import { InfoPill, toneFromStatus } from "./ui";

export function RunControlPanel({
  runId,
  canCancel,
  projectId,
}: {
  runId: string;
  canCancel: boolean;
  projectId?: string;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("Queue controls keep replay and cancellation visible to operators.");
  const [busyAction, setBusyAction] = useState("");
  const [runnerHealth, setRunnerHealth] = useState<RunnerHealthPayload | null>(null);
  const baseUrl = useMemo(
    () => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "",
    [],
  );

  useEffect(() => {
    let cancelled = false;
    async function loadHealth() {
      try {
        const response = await fetch(`${baseUrl}/api/runner/health`, {
          credentials: "include",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (!response.ok) {
          return;
        }
        const payload = (await response.json()) as RunnerHealthPayload;
        if (!cancelled) {
          setRunnerHealth(payload);
        }
      } catch {
        // keep previous state
      }
    }
    void loadHealth();
    const handle = window.setInterval(() => {
      void loadHealth();
    }, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(handle);
    };
  }, [baseUrl]);

  async function invoke(action: "retry" | "cancel") {
    setBusyAction(action);
    setMessage(action === "retry" ? "Retrying run..." : "Cancelling run...");
    try {
      const response = await fetch(`${baseUrl}/api/runs/${runId}/${action}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? `Unable to ${action} run.`);
      }
      if (action === "retry" && payload.run?.id) {
        router.push(`/runs/${payload.run.id}`);
      } else {
        router.refresh();
      }
      setMessage(action === "retry" ? `Queued retry as ${payload.run?.id}.` : `Run ${payload.run?.status ?? "cancelled"}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : `Unable to ${action} run.`);
    } finally {
      setBusyAction("");
    }
  }

  const projectQueue = (runnerHealth?.queueDetails ?? []).filter((item) => !projectId || item.projectId === projectId);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        <InfoPill tone={runnerHealth?.workerAlive ? "success" : "warn"}>
          Worker {runnerHealth?.workerAlive ? "online" : "offline"}
        </InfoPill>
        <InfoPill tone="sky">{runnerHealth?.queuedCount ?? 0} queued</InfoPill>
        <InfoPill tone="violet">{runnerHealth?.activeCount ?? 0} active</InfoPill>
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => invoke("retry")}
          disabled={busyAction !== ""}
          className="rounded-full bg-[var(--night)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {busyAction === "retry" ? "Retrying..." : "Retry run"}
        </button>
        <button
          type="button"
          onClick={() => invoke("cancel")}
          disabled={!canCancel || busyAction !== ""}
          className="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-900 disabled:opacity-60"
        >
          {busyAction === "cancel" ? "Cancelling..." : "Cancel run"}
        </button>
      </div>
      <p className="text-sm text-[var(--muted)]">{message}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <article className="app-card-muted p-4">
          <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Runner policies</p>
          <div className="mt-3 grid gap-2 text-sm text-[var(--muted)]">
            <p>Execution target: {runnerHealth?.executionTarget ?? "unknown"}</p>
            <p>Max active runs: {runnerHealth?.policies.maxActiveRuns ?? 1}</p>
            <p>Project mutual exclusion: {runnerHealth?.policies.projectMutualExclusion ? "enabled" : "disabled"}</p>
          </div>
        </article>
        <article className="app-card-muted p-4">
          <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Project queue snapshot</p>
          {projectQueue.length ? (
            <div className="mt-3 grid gap-2">
              {projectQueue.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[1rem] border border-[var(--line)] bg-white px-3 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-[var(--ink)]">{item.name}</p>
                    <p className="text-[var(--muted)]">Queue position {item.queuePosition}</p>
                  </div>
                  <InfoPill tone={toneFromStatus(item.status)}>{item.status}</InfoPill>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-[var(--muted)]">No queued project runs currently match this run context.</p>
          )}
        </article>
      </div>
    </div>
  );
}
