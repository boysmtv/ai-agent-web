"use client";

import { useMemo, useState } from "react";

import type { AuditRecord } from "../_lib/control-plane";
import { formatJakartaDateTime, InfoPill } from "./ui";

export function AuditTrail({ entries }: { entries: AuditRecord[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    return entries.filter((entry) => {
      const haystack = [entry.actor, entry.action, entry.projectId, entry.summary].join(" ").toLowerCase();
      return !query.trim() || haystack.includes(query.trim().toLowerCase());
    });
  }, [entries, query]);

  return (
    <div className="grid gap-4">
      <label className="grid gap-2 text-sm">
        <span className="font-medium text-[var(--muted)]">Search audit trail</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by actor, action, or summary"
          className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 outline-none transition focus:border-[var(--accent-ink)]"
        />
      </label>
      <p className="text-sm text-[var(--muted)]">{filtered.length} audit record(s) match the current filters.</p>
      <div className="grid gap-3">
        {filtered.map((entry) => (
          <article key={entry.id} className="rounded-[1.3rem] border border-[var(--line)] bg-[var(--sand)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{entry.action}</p>
                <h4 className="mt-2 text-base font-semibold">{entry.summary}</h4>
              </div>
              <InfoPill>{entry.actor}</InfoPill>
            </div>
            <p className="mt-3 text-sm text-[var(--muted)]">
              Project: {entry.projectId || "workspace"} · {formatJakartaDateTime(entry.timestamp)}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
