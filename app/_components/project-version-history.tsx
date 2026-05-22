"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { VersionRecord } from "../_data/platform";
import { compareVersionLabelsDescending, InfoPill, PaginationControls, toneFromStatus } from "./ui";

export function ProjectVersionHistory({ versions }: { versions: VersionRecord[] }) {
  const [page, setPage] = useState(1);
  const sorted = useMemo(
    () =>
      [...versions].sort((left, right) => {
        const versionOrder = compareVersionLabelsDescending(left.version, right.version);
        if (versionOrder !== 0) {
          return versionOrder;
        }
        return (right.createdAt ?? "").localeCompare(left.createdAt ?? "");
      }),
    [versions],
  );
  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paged = sorted.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-[var(--muted)]">{sorted.length} project version record(s)</p>
        <PaginationControls
          page={page}
          pageCount={pageCount}
          onPrevious={() => setPage((current) => Math.max(1, current - 1))}
          onNext={() => setPage((current) => Math.min(pageCount, current + 1))}
        />
      </div>
      {paged.length ? (
        paged.map((item) => (
          <article key={`${item.projectId}:${item.version}`} className="app-card-muted p-4">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-lg font-semibold">{item.version}</h4>
              <InfoPill tone={toneFromStatus(item.state)}>{item.state}</InfoPill>
            </div>
            <p className="mt-2 text-sm text-[var(--muted)]">{item.summary}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <InfoPill tone="violet">Source brief: {item.source}</InfoPill>
              <InfoPill tone={item.storageStatus === "mirrored" ? "success" : "warn"}>
                {item.storageStatus === "mirrored" ? "Snapshot mirrored" : "Snapshot pending"}
              </InfoPill>
            </div>
            {item.projectId ? (
              <Link href={`/versions/${item.projectId}/${item.version}`} className="secondary-button mt-4 inline-flex">
                View project version detail
              </Link>
            ) : null}
          </article>
        ))
      ) : (
        <p className="text-sm text-[var(--muted)]">No additional version cards yet for this project.</p>
      )}
    </div>
  );
}
