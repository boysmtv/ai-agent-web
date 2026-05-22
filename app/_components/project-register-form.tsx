"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { InlineLoading } from "./ui";

export function ProjectRegisterForm() {
  const router = useRouter();
  const [projectDir, setProjectDir] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Other");
  const [stackId, setStackId] = useState("other");
  const [summary, setSummary] = useState("Imported existing project from the repo workspace.");
  const [message, setMessage] = useState("Register an existing project so the control plane can track it.");
  const [submitting, setSubmitting] = useState(false);

  const baseUrl = useMemo(() => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "", []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setMessage("Registering project path...");
    try {
      const response = await fetch(`${baseUrl}/api/projects/register`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_dir: projectDir,
          name,
          category,
          stack_id: stackId,
          summary,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to register project.");
      }
      setMessage(`Registered ${payload.project?.name ?? "project"}.`);
      if (payload.project?.id) {
        router.push(`/projects/${payload.project.id}`);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to register project.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <label className="grid gap-2">
        <span className="text-sm font-medium text-[var(--muted)]">Existing project path</span>
        <input
          value={projectDir}
          onChange={(event) => setProjectDir(event.target.value)}
          className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm outline-none"
        />
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2">
          <span className="text-sm font-medium text-[var(--muted)]">Display name</span>
          <input value={name} onChange={(event) => setName(event.target.value)} className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm outline-none" />
        </label>
        <label className="grid gap-2">
          <span className="text-sm font-medium text-[var(--muted)]">Category</span>
          <input value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm outline-none" />
        </label>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-2">
          <span className="text-sm font-medium text-[var(--muted)]">Stack hint</span>
          <input value={stackId} onChange={(event) => setStackId(event.target.value)} className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm outline-none" />
        </label>
        <label className="grid gap-2">
          <span className="text-sm font-medium text-[var(--muted)]">Summary</span>
          <input value={summary} onChange={(event) => setSummary(event.target.value)} className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm outline-none" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={submitting} className="rounded-full bg-[var(--night)] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">
          {submitting ? <InlineLoading label="Registering..." /> : "Register existing project"}
        </button>
        <p className="text-sm text-[var(--muted)]">{message}</p>
      </div>
    </form>
  );
}
