"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import type { BriefRecord, RunnerHealthPayload } from "../_lib/control-plane";
import type { RunRecord } from "../_data/platform";
import { InfoPill, InlineLoading, toneFromStatus } from "./ui";

function defaultConfigForStack(stackId: string) {
  const normalized = stackId.toLowerCase();
  if (normalized.startsWith("android-")) {
    return "config/system.mytest.toml";
  }
  if (normalized.startsWith("backend-")) {
    return "config/system.mytest.toml";
  }
  return "config/system.mytest.toml";
}

export function ProjectRunPanel({
  projectId,
  projectDir,
  stackId,
  briefs,
  initialRunnerHealth,
}: {
  projectId: string;
  projectDir: string;
  stackId: string;
  briefs: BriefRecord[];
  initialRunnerHealth: RunnerHealthPayload | null;
}) {
  const router = useRouter();
  const baseUrl = useMemo(() => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "", []);
  const publishedBriefs = briefs.filter((item) => item.status === "published" || item.status === "executed");
  const [problemFile, setProblemFile] = useState(publishedBriefs[0]?.path ?? briefs[0]?.path ?? "");
  const [configFile, setConfigFile] = useState(defaultConfigForStack(stackId));
  const [runnerMode, setRunnerMode] = useState<"process" | "docker">("docker");
  const [runnerHealth, setRunnerHealth] = useState<RunnerHealthPayload | null>(initialRunnerHealth);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("Launch a project-scoped pipeline with the registered path, selected brief, and current queue policy.");
  const [createdRun, setCreatedRun] = useState<RunRecord | null>(null);
  const projectQueue = (runnerHealth?.queueDetails ?? []).filter((item) => item.projectId === projectId);

  useEffect(() => {
    let cancelled = false;
    async function loadRunnerHealth() {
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
        // Keep the last known runner snapshot.
      }
    }
    void loadRunnerHealth();
    const handle = window.setInterval(() => {
      void loadRunnerHealth();
    }, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(handle);
    };
  }, [baseUrl]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setMessage("Submitting project run...");
    try {
      const response = await fetch(`${baseUrl}/api/runs`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_dir: projectDir,
          problem_file: problemFile || undefined,
          config_file: configFile,
          runner_mode: runnerMode,
        }),
      });
      const payload = (await response.json()) as { run?: RunRecord | null; detail?: string };
      if (!response.ok || !payload.run) {
        throw new Error(payload.detail ?? "Unable to launch the project run.");
      }
      setCreatedRun(payload.run);
      setMessage(
        payload.run.queuePosition && payload.run.queuePosition > 1
          ? `Run queued in position ${payload.run.queuePosition}.`
          : "Run queued successfully.",
      );
      router.push(`/runs/${payload.run.id}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to launch the project run.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-4" data-project-run-panel="true">
      <div className="flex flex-wrap items-center gap-2">
        <InfoPill tone={initialRunnerHealth?.workerAlive ? "success" : "warn"}>
          Worker {runnerHealth?.workerAlive ? "online" : "offline"}
        </InfoPill>
        <InfoPill tone="sky">{runnerHealth?.queuedCount ?? 0} queued</InfoPill>
        <InfoPill tone="violet">{runnerHealth?.activeCount ?? 0} active</InfoPill>
        <InfoPill tone="light">Max active {runnerHealth?.maxActiveRuns ?? 1}</InfoPill>
      </div>

      <form onSubmit={onSubmit} className="grid gap-4">
        <label className="grid gap-2">
          <span className="text-sm font-medium text-[var(--muted)]">Published brief</span>
          <select
            value={problemFile}
            onChange={(event) => setProblemFile(event.target.value)}
            className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm text-[var(--ink)] outline-none"
          >
            <option value="">No brief file</option>
            {briefs.map((brief) => (
              <option key={brief.path} value={brief.path}>
                {brief.name} · {brief.status}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-2">
            <span className="text-sm font-medium text-[var(--muted)]">Config file</span>
            <input
              value={configFile}
              onChange={(event) => setConfigFile(event.target.value)}
              className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm text-[var(--ink)] outline-none"
            />
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-medium text-[var(--muted)]">Runner mode</span>
            <select
              value={runnerMode}
              onChange={(event) => setRunnerMode(event.target.value as "process" | "docker")}
              className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm text-[var(--ink)] outline-none"
            >
              <option value="docker">docker</option>
              <option value="process">process</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={submitting || !projectDir}
            className="rounded-full bg-[var(--night)] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {submitting ? <InlineLoading label="Queueing..." /> : "Launch project run"}
          </button>
          <p className="text-sm text-[var(--muted)]">{message}</p>
        </div>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        <article className="app-card-muted p-4">
          <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Queue governance</p>
          <div className="mt-3 grid gap-2 text-sm text-[var(--muted)]">
            <p>Project mutual exclusion: {runnerHealth?.policies.projectMutualExclusion ? "enabled" : "disabled"}</p>
            <p>Retry allowed: {runnerHealth?.policies.retryAllowed ? "yes" : "no"}</p>
            <p>Cancel allowed: {runnerHealth?.policies.cancelAllowed ? "yes" : "no"}</p>
          </div>
        </article>
        <article className="app-card-muted p-4">
          <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Project queue</p>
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
            <p className="mt-2 text-sm text-[var(--muted)]">No queued run currently belongs to this project.</p>
          )}
        </article>
      </div>

      {createdRun ? (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--mist)] px-4 py-3 text-sm text-[var(--ink)]">
          Created run <Link className="font-semibold underline" href={`/runs/${createdRun.id}`}>{createdRun.id}</Link>
        </div>
      ) : null}
    </div>
  );
}
