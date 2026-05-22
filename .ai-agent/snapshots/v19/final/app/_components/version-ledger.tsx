"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { VersionRecord } from "../_data/platform";
import { compareVersionLabelsDescending, InfoPill, PaginationControls, toneFromStatus } from "./ui";

const baseUrl = process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "";

export function VersionLedger({ versions }: { versions: VersionRecord[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [projectId, setProjectId] = useState("all");
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState("");
  const [restoring, setRestoring] = useState("");
  const pageSize = 6;

  const filtered = useMemo(() => {
    return versions
      .filter((item) => {
        const haystack = [item.project, item.version, item.source, item.summary, item.state].join(" ").toLowerCase();
        const queryMatch = !query.trim() || haystack.includes(query.trim().toLowerCase());
        const statusMatch = status === "all" || item.state.toLowerCase() === status.toLowerCase();
        const projectMatch = projectId === "all" || item.projectId === projectId;
        return queryMatch && statusMatch && projectMatch;
      })
      .sort((left, right) => {
        const versionOrder = compareVersionLabelsDescending(left.version, right.version);
        if (versionOrder !== 0) {
          return versionOrder;
        }
        return (right.createdAt ?? "").localeCompare(left.createdAt ?? "");
      });
  }, [versions, query, status, projectId]);

  const states = Array.from(new Set(versions.map((item) => item.state)));
  const projects = Array.from(new Set(versions.map((item) => item.projectId).filter(Boolean))) as string[];
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  async function restore(projectId: string | undefined, version: string) {
    if (!projectId) {
      setMessage(`Unable to restore ${version}: project id is missing.`);
      return;
    }
    setRestoring(`${projectId}:${version}`);
    setMessage("");
    try {
      const response = await fetch(`${baseUrl}/api/versions/restore`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project_id: projectId, version }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? "Restore failed");
      }
      const restoredFrom = payload.restore?.restoredFrom ? ` from ${payload.restore.restoredFrom.replace("_", " ")}` : "";
      setMessage(`Restored ${payload.restore.activeVersion} for ${projectId} into final/${restoredFrom}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Restore failed.");
    } finally {
      setRestoring("");
    }
  }

  return (
    <div className="grid gap-4">
      <div className="app-card-sand grid gap-3 p-4 md:grid-cols-[1fr_220px_220px]">
        <label className="grid gap-2 text-sm">
          <span className="font-medium text-[var(--muted)]">Search versions</span>
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search by project, source brief, or project version"
            className="field-shell"
          />
        </label>
        <label className="grid gap-2 text-sm">
          <span className="font-medium text-[var(--muted)]">State</span>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="field-shell"
          >
            <option value="all">All states</option>
            {states.map((item) => (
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

      {message ? <p className="text-sm text-[var(--accent-ink)]">{message}</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--muted)]">{filtered.length} version record(s) match the current filters.</p>
        <PaginationControls
          page={page}
          pageCount={pageCount}
          onPrevious={() => setPage((current) => Math.max(1, current - 1))}
          onNext={() => setPage((current) => Math.min(pageCount, current + 1))}
        />
      </div>

      <div className="masonry-grid">
        {paged.map((item) => (
          <article key={`${item.project}-${item.version}`} className="masonry-item app-card-muted p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{item.project}</p>
                <h4 className="mt-2 text-xl font-semibold">{item.version}</h4>
              </div>
              <InfoPill tone={toneFromStatus(item.state)}>{item.state}</InfoPill>
            </div>
            <p className="mt-3 text-sm leading-6 text-[var(--muted)]">{item.summary}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <InfoPill tone="violet">Source brief: {item.source}</InfoPill>
              <InfoPill tone={toneFromStatus(item.completionStatus ?? "completed")}>{item.completionStatus ?? "completed"}</InfoPill>
              <InfoPill tone={item.storageStatus === "mirrored" ? "sky" : "warn"}>{item.storageStatus ?? "pending"}</InfoPill>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/70">
              <div className="h-full rounded-full bg-gradient-to-r from-[var(--violet)] via-[var(--sky)] to-[var(--highlight)]" style={{ width: `${item.state === "Active" ? 90 : 62}%` }} />
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              {item.projectId ? (
                <Link href={`/versions/${item.projectId}/${item.version}`} className="secondary-button">
                  View detail
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => restore(item.projectId, item.version)}
                disabled={restoring === `${item.projectId}:${item.version}`}
                className="action-button disabled:cursor-not-allowed disabled:opacity-55"
              >
                {restoring === `${item.projectId}:${item.version}` ? "Restoring..." : "Restore into final"}
              </button>
              {item.projectId ? (
                <a
                  href={`${baseUrl}/api/versions/${item.projectId}/${item.version}/download`}
                  className="secondary-button"
                  target="_blank"
                  rel="noreferrer"
                >
                  Download snapshot archive
                </a>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
