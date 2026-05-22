"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { RunRecord } from "../_data/platform";
import { InfoPill, toneFromStatus } from "./ui";

export function RunsBrowser({ runs }: { runs: RunRecord[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [projectId, setProjectId] = useState("all");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const filteredRuns = runs.filter((run) => {
      const projectKey =
        run.projectId ||
        run.projectDir?.split("/").filter(Boolean).at(-1) ||
        run.problemFile?.split("/").filter(Boolean).slice(-2, -1)[0] ||
        run.owner;
      const haystack = [run.name, run.workflow, run.phase, run.owner, run.status, run.risk, projectKey].join(" ").toLowerCase();
      const queryMatch = !query.trim() || haystack.includes(query.trim().toLowerCase());
      const statusMatch = status === "all" || run.status.toLowerCase() === status.toLowerCase();
      const projectMatch = projectId === "all" || projectKey === projectId;
      return queryMatch && statusMatch && projectMatch;
    });
    return filteredRuns.sort((left, right) => {
      const liveOrder = Number(right.status === "Running" || right.status === "Queued") - Number(left.status === "Running" || left.status === "Queued");
      if (liveOrder !== 0) {
        return liveOrder;
      }
      const leftDate = Date.parse(String((left as RunRecord & { createdAt?: string }).createdAt ?? ""));
      const rightDate = Date.parse(String((right as RunRecord & { createdAt?: string }).createdAt ?? ""));
      if (!Number.isNaN(leftDate) && !Number.isNaN(rightDate) && leftDate !== rightDate) {
        return rightDate - leftDate;
      }
      return right.name.localeCompare(left.name);
    });
  }, [runs, query, status, projectId]);

  const statuses = Array.from(new Set(runs.map((run) => run.status)));
  const projects = Array.from(
    new Set(
      runs
        .map((run) => run.projectId || run.projectDir?.split("/").filter(Boolean).at(-1) || run.problemFile?.split("/").filter(Boolean).slice(-2, -1)[0])
        .filter(Boolean),
    ),
  ) as string[];
  const pageSize = 4;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRuns = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="grid gap-4">
      <div className="app-card-sand grid gap-3 p-4 md:grid-cols-[1fr_220px_220px]">
        <label className="grid gap-2 text-sm">
          <span className="font-medium text-[var(--muted)]">Search runs</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by workflow, phase, owner, or run name"
            className="field-shell"
          />
        </label>
        <label className="grid gap-2 text-sm">
          <span className="font-medium text-[var(--muted)]">Status</span>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="field-shell"
          >
            <option value="all">All statuses</option>
            {statuses.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-sm">
          <span className="font-medium text-[var(--muted)]">Project</span>
          <select
            value={projectId}
            onChange={(event) => {
              setProjectId(event.target.value);
              setPage(1);
            }}
            className="field-shell"
          >
            <option value="all">All projects</option>
            {projects.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--muted)]">{filtered.length} run(s) match the current filters.</p>
        <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page === 1}
            className="secondary-button disabled:opacity-50"
          >
            Previous
          </button>
          <span>
            Page {page} / {pageCount}
          </span>
          <button
            type="button"
            onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
            disabled={page === pageCount}
            className="secondary-button disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>

      <div className="grid gap-4">
        {pagedRuns.map((run) => (
          <article key={run.id} className="app-card-muted p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{run.workflow}</p>
                <h4 className="mt-2 text-xl font-semibold">{run.name}</h4>
              </div>
              <InfoPill tone={toneFromStatus(run.status)}>{run.status}</InfoPill>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <article className="rounded-[1rem] border border-[var(--line)] bg-white/80 px-4 py-3 text-sm">
                <p className="text-[var(--muted)]">Phase</p>
                <p className="mt-1 font-medium text-[var(--ink)]">{run.phase}</p>
              </article>
              <article className="rounded-[1rem] border border-[var(--line)] bg-white/80 px-4 py-3 text-sm">
                <p className="text-[var(--muted)]">Started</p>
                <p className="mt-1 font-medium text-[var(--ink)]">{run.startedAt}</p>
              </article>
            </div>
            <p className="mt-4 text-sm leading-6 text-[var(--muted)]">
              Open the live run page to follow status changes, event trace, testing evidence, and the latest AI-Agent log tail in real time.
            </p>
            <Link href={`/runs/${run.id}`} className="action-button mt-4">
              Open live status and logs
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
