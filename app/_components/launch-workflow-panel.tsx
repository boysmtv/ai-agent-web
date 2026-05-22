"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { InlineLoading } from "./ui";

const DEFAULT_PROJECT_DIR = "project/web/ai-agent-web";
const DEFAULT_PROBLEM_FILE = "project/web/ai-agent-web/brief/brief.md";
const DEFAULT_CONFIG_FILE = "config/system.mytest.toml";

export function LaunchWorkflowPanel() {
  const router = useRouter();
  const [projectDir, setProjectDir] = useState(DEFAULT_PROJECT_DIR);
  const [problemFile, setProblemFile] = useState(DEFAULT_PROBLEM_FILE);
  const [configFile, setConfigFile] = useState(DEFAULT_CONFIG_FILE);
  const [runnerMode, setRunnerMode] = useState<"process" | "docker">("docker");
  const [status, setStatus] = useState<string>("Idle");
  const [createdRunId, setCreatedRunId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setStatus("Submitting...");
    setCreatedRunId("");

    const baseUrl = process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "";

    try {
      const response = await fetch(`${baseUrl}/api/runs`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          project_dir: projectDir,
          problem_file: problemFile,
          config_file: configFile,
          runner_mode: runnerMode,
        }),
      });

      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }

      const payload = (await response.json()) as { run?: { id?: string } };
      const runId = payload.run?.id ?? "";
      setCreatedRunId(runId);
      setStatus("Run queued successfully.");
      if (runId) {
        router.push(`/runs/${runId}`);
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to submit run.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <label className="grid gap-2">
        <span className="text-sm font-medium text-[var(--muted)]">Project directory</span>
        <input
          value={projectDir}
          onChange={(event) => setProjectDir(event.target.value)}
          className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm text-[var(--ink)] outline-none"
        />
      </label>

      <label className="grid gap-2">
        <span className="text-sm font-medium text-[var(--muted)]">Brief / problem file</span>
        <input
          value={problemFile}
          onChange={(event) => setProblemFile(event.target.value)}
          className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm text-[var(--ink)] outline-none"
        />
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
            <option value="process">process</option>
            <option value="docker">docker</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-full bg-[var(--night)] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {submitting ? <InlineLoading label="Submitting..." /> : "Launch workflow"}
        </button>
        <p className="text-sm text-[var(--muted)]">{status}</p>
      </div>

      {createdRunId ? (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--mist)] px-4 py-3 text-sm text-[var(--ink)]">
          Created run: <span className="font-semibold">{createdRunId}</span>
        </div>
      ) : null}
    </form>
  );
}
