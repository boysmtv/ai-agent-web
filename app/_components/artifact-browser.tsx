"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { ArtifactRecord } from "../_data/platform";
import { extractVersionNumber, InfoPill, PaginationControls } from "./ui";

export function ArtifactBrowser({ artifacts }: { artifacts: ArtifactRecord[] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [projectId, setProjectId] = useState("all");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    return artifacts
      .filter((artifact) => {
        const haystack = [artifact.name, artifact.path, artifact.project, artifact.kind].join(" ").toLowerCase();
        const queryMatch = !query.trim() || haystack.includes(query.trim().toLowerCase());
        const kindMatch = kind === "all" || artifact.kind === kind;
        const projectMatch = projectId === "all" || artifact.projectId === projectId;
        return queryMatch && kindMatch && projectMatch;
      })
      .sort((left, right) => {
        const versionOrder = extractVersionNumber(right.path || right.name) - extractVersionNumber(left.path || left.name);
        if (versionOrder !== 0) {
          return versionOrder;
        }
        return (right.path || right.name).localeCompare(left.path || left.name);
      });
  }, [artifacts, query, kind, projectId]);

  const kinds = Array.from(new Set(artifacts.map((artifact) => artifact.kind)));
  const projects = Array.from(new Set(artifacts.map((artifact) => artifact.projectId).filter(Boolean))) as string[];
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="grid gap-4">
      <div className="app-card-sand grid gap-3 p-4 md:grid-cols-[1fr_220px_220px]">
        <label className="grid gap-2 text-sm">
          <span className="font-medium text-[var(--muted)]">Search artifacts</span>
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search by artifact, project, or path"
            className="field-shell"
          />
        </label>
        <label className="grid gap-2 text-sm">
          <span className="font-medium text-[var(--muted)]">Kind</span>
          <select
            value={kind}
            onChange={(event) => {
              setKind(event.target.value);
              setPage(1);
            }}
            className="field-shell"
          >
            <option value="all">All kinds</option>
            {kinds.map((item) => (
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
        <p className="text-sm text-[var(--muted)]">{filtered.length} artifact(s) match the current filters.</p>
        <PaginationControls
          page={page}
          pageCount={pageCount}
          onPrevious={() => setPage((current) => Math.max(1, current - 1))}
          onNext={() => setPage((current) => Math.min(pageCount, current + 1))}
        />
      </div>

      <div className="masonry-grid">
        {paged.map((artifact) => (
          <article key={artifact.id} className="masonry-item app-card-muted p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{artifact.project}</p>
                <h4 className="mt-2 text-xl font-semibold">{artifact.name}</h4>
              </div>
              <InfoPill tone="sky">{artifact.kind}</InfoPill>
            </div>
            <p className="mt-4 break-all text-sm leading-6 text-[var(--muted)]">{artifact.path}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <InfoPill tone="violet">{artifact.source}</InfoPill>
              <InfoPill>{artifact.projectId}</InfoPill>
              <InfoPill tone={artifact.storageStatus === "mirrored" ? "success" : "warn"}>
                {artifact.storageStatus === "mirrored" ? "Object mirrored" : "Object pending"}
              </InfoPill>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-[1rem] border border-[var(--line)] bg-white/70 px-4 py-3 text-xs uppercase tracking-[0.22em] text-[var(--muted)]">
              <span>Evidence linked</span>
              <span>{artifact.kind}</span>
            </div>
            <Link href={`/artifacts/${encodeURIComponent(artifact.id)}`} className="action-button mt-4">
              Open artifact detail
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
