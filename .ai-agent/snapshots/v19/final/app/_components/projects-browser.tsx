"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { ProjectRecord } from "../_data/platform";
import { compareVersionLabelsDescending, InfoPill, toneFromStatus } from "./ui";

export function ProjectsBrowser({ projects }: { projects: ProjectRecord[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [stack, setStack] = useState("all");

  const filtered = useMemo(() => {
    return projects.filter((project) => {
      const haystack = [
        project.name,
        project.category,
        project.summary,
        project.owner,
        project.reviewer ?? "",
        project.stackLabel ?? project.stackId ?? "",
        project.primaryGoal ?? "",
        ...(project.capabilities ?? []),
        ...project.memorySignals,
      ]
        .join(" ")
        .toLowerCase();
      const queryMatch = !query.trim() || haystack.includes(query.trim().toLowerCase());
      const statusMatch = status === "all" || project.status.toLowerCase() === status.toLowerCase();
      const stackMatch = stack === "all" || (project.stackId ?? "unknown") === stack;
      return queryMatch && statusMatch && stackMatch;
    });
  }, [projects, query, stack, status]);

  const statuses = Array.from(new Set(projects.map((project) => project.status)));
  const stacks = Array.from(
    new Map(
      projects
        .filter((project) => project.stackId)
        .map((project) => [project.stackId as string, project.stackLabel ?? project.stackId ?? "Unknown"]),
    ).entries(),
  );
  const sorted = useMemo(() => {
    return [...filtered].sort((left, right) => {
      const versionOrder = compareVersionLabelsDescending(left.version ?? "", right.version ?? "");
      if (versionOrder !== 0) {
        return versionOrder;
      }
      const readinessLeft = String(left.readinessState ?? "");
      const readinessRight = String(right.readinessState ?? "");
      const readinessOrder = readinessRight.localeCompare(readinessLeft);
      if (readinessOrder !== 0) {
        return readinessOrder;
      }
      return left.name.localeCompare(right.name);
    });
  }, [filtered]);

  return (
    <div className="grid gap-4">
      <div className="app-card-sand grid gap-3 p-4 md:grid-cols-[1fr_220px_220px]">
        <label className="grid gap-2 text-sm">
          <span className="font-medium text-[var(--muted)]">Search projects</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by project, owner, or memory signal"
            className="field-shell"
          />
        </label>
        <label className="grid gap-2 text-sm">
          <span className="font-medium text-[var(--muted)]">Status</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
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
          <span className="font-medium text-[var(--muted)]">Stack</span>
          <select
            value={stack}
            onChange={(event) => setStack(event.target.value)}
            className="field-shell"
          >
            <option value="all">All stacks</option>
            {stacks.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-sm text-[var(--muted)]">{filtered.length} project(s) match the current filters.</p>

      <div className="grid gap-4">
        {sorted.map((project) => (
          <article key={project.id} className="app-card-muted p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{project.id}</p>
                <h4 className="mt-2 text-xl font-semibold">{project.name}</h4>
              </div>
              <InfoPill tone={toneFromStatus(project.status)}>{project.status}</InfoPill>
            </div>
            <p className="mt-4 text-sm leading-6 text-[var(--muted)]">{project.summary}</p>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <article className="rounded-[1.1rem] border border-[var(--line)] bg-white/80 p-3 text-sm">
                <p className="text-[var(--muted)]">Active version</p>
                <p className="mt-1 font-medium text-[var(--ink)]">{project.version}</p>
              </article>
              <article className="rounded-[1.1rem] border border-[var(--line)] bg-white/80 p-3 text-sm">
                <p className="text-[var(--muted)]">Readiness</p>
                <p className="mt-1 font-medium text-[var(--ink)]">{project.readinessState ?? "Draft intake"}</p>
              </article>
              <article className="rounded-[1.1rem] border border-[var(--line)] bg-white/80 p-3 text-sm">
                <p className="text-[var(--muted)]">Stack</p>
                <p className="mt-1 font-medium text-[var(--ink)]">{project.stackLabel ?? project.stackId ?? "--"}</p>
              </article>
            </div>
            {project.capabilities?.length ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {project.capabilities.slice(0, 3).map((capability) => (
                  <InfoPill key={capability} tone="sky">{capability}</InfoPill>
                ))}
              </div>
            ) : null}
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-4">
              <InfoPill tone="light">Owner: {project.owner}</InfoPill>
              <InfoPill tone="light">Reviewer: {project.reviewer ?? "Reviewer"}</InfoPill>
              {project.targetPlatform ? <InfoPill tone="light">{project.targetPlatform}</InfoPill> : null}
            </div>
            <Link href={`/projects/${project.id}`} className="action-button mt-4">
              Open project detail
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
