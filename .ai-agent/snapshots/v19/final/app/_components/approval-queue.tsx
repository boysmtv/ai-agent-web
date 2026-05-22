"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import type { ApprovalRecord } from "../_data/platform";
import { InfoPill, InlineLoading, toneFromStatus } from "./ui";

type ApprovalQueueProps = {
  initialApprovals: ApprovalRecord[];
};

export function ApprovalQueue({ initialApprovals }: ApprovalQueueProps) {
  const [approvals, setApprovals] = useState(initialApprovals);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string>("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [projectId, setProjectId] = useState("all");
  const [page, setPage] = useState(1);
  const [ready, setReady] = useState(false);
  const baseUrl = useMemo(
    () => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "",
    [],
  );

  useEffect(() => {
    setReady(true);
  }, []);

  const filtered = useMemo(() => {
    return approvals.filter((approval) => {
      const haystack = [
        approval.title,
        approval.reason,
        approval.policy,
        approval.requestedBy,
        approval.status,
        approval.projectId,
        approval.briefName,
        approval.targetVersion,
        approval.approvalType,
        approval.changeSummary,
      ]
        .join(" ")
        .toLowerCase();
      const queryMatch = !query.trim() || haystack.includes(query.trim().toLowerCase());
      const statusMatch = status === "all" || approval.status.toLowerCase() === status.toLowerCase();
      const projectMatch = projectId === "all" || approval.projectId === projectId;
      return queryMatch && statusMatch && projectMatch;
    });
  }, [approvals, query, status, projectId]);

  const statuses = Array.from(new Set(approvals.map((approval) => approval.status)));
  const projects = Array.from(new Set(approvals.map((approval) => approval.projectId).filter(Boolean))) as string[];
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  async function decide(approvalId: string, decision: "approved" | "rejected") {
    setPendingId(approvalId);
    setError("");
    try {
      const response = await fetch(`${baseUrl}/api/approvals/${approvalId}`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          decision,
          actor: "web-operator",
        }),
      });

      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }

      const payload = (await response.json()) as { approval?: ApprovalRecord };
      if (!payload.approval) {
        throw new Error("Approval response was empty.");
      }

      setApprovals((current) =>
        current.map((item) => (item.id === approvalId ? payload.approval ?? item : item)),
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Failed to update approval.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="grid gap-4" data-approval-queue-ready={ready ? "true" : "false"}>
      <div className="app-card-sand grid gap-3 p-4 md:grid-cols-[1fr_220px_220px]">
        <label className="grid gap-2 text-sm">
          <span className="font-medium text-[var(--muted)]">Search approvals</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title, reason, requester, or project"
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
        <p className="text-sm text-[var(--muted)]">{filtered.length} approval record(s) match the current filters.</p>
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

      <div className="masonry-grid">
        {paged.map((approval) => {
          const isWaiting = approval.status === "Waiting";
          const disabled = pendingId === approval.id;
          return (
            <article key={approval.id} className="masonry-item app-card-muted p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{approval.approvalType ?? approval.policy}</p>
                  <h4 className="mt-2 text-xl font-semibold">{approval.title}</h4>
                </div>
                <InfoPill tone={toneFromStatus(approval.status)}>{approval.status}</InfoPill>
              </div>
              <p className="mt-3 text-sm leading-6 text-[var(--muted)]">{approval.changeSummary ?? approval.reason}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs text-[var(--muted)]">
                <InfoPill tone="light">{approval.projectId ?? "workspace"}</InfoPill>
                <InfoPill tone="light">{approval.briefName ?? "--"}</InfoPill>
                <InfoPill tone="light">{approval.targetVersion ?? "--"}</InfoPill>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href={`/approvals/${approval.id}`} className="secondary-button">
                  Open approval
                </Link>
                <button
                  type="button"
                  disabled={!isWaiting || disabled || !ready}
                  onClick={() => decide(approval.id, "approved")}
                  className="action-button disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {disabled ? <InlineLoading label="Updating..." /> : "Approve"}
                </button>
                <button
                  type="button"
                  disabled={!isWaiting || disabled || !ready}
                  onClick={() => decide(approval.id, "rejected")}
                  className="secondary-button disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Reject
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {error ? (
        <div className="rounded-[1.2rem] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}
    </div>
  );
}
