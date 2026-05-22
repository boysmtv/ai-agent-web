"use client";

import { useState } from "react";

import { type MemorySearchResult, searchMemory } from "../_lib/control-plane";
import { InfoPill, InlineLoading } from "./ui";

export function MemorySearchPanel() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MemorySearchResult[]>([]);
  const [status, setStatus] = useState("Search indexed memory to inspect briefs and stored project knowledge.");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setStatus("Searching indexed memory...");
    try {
      const found = await searchMemory(query, 8);
      setResults(found);
      setStatus(found.length ? `Found ${found.length} indexed memory result(s).` : "No indexed memory matched the current query.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to search memory.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="app-card-sand grid gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Memory search</p>
          <h3 className="mt-2 text-xl font-semibold text-[var(--ink)]">Search indexed memory</h3>
        </div>
        <InfoPill tone="sky">pgvector-backed index</InfoPill>
      </div>
      <form onSubmit={onSubmit} className="grid gap-3 md:grid-cols-[1fr_auto]">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search briefs, project memory, symbols, or architecture notes"
          className="field-shell"
        />
        <button
          type="submit"
          disabled={loading}
          className="action-button disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? <InlineLoading label="Searching..." /> : "Search memory"}
        </button>
      </form>
      <p className="text-sm text-[var(--muted)]">{status}</p>
      <div className="grid gap-3">
        {loading ? (
          <div className="rounded-[1.4rem] border border-[var(--line)] bg-white/80 p-4">
            <InlineLoading label="Searching indexed memory..." size="md" />
          </div>
        ) : (
          results.map((result) => (
              <article key={result.docId} className="rounded-[1.4rem] border border-[var(--line)] bg-white/80 p-4">
                <div className="flex flex-wrap gap-2">
                  <InfoPill tone="accent">{result.projectId}</InfoPill>
                  <InfoPill>{result.scope}</InfoPill>
                </div>
                <h4 className="mt-3 text-lg font-semibold text-[var(--ink)]">{result.title}</h4>
                <p className="mt-2 break-all text-xs text-[var(--muted)]">{result.path}</p>
                <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
                  {result.content.slice(0, 220)}
                  {result.content.length > 220 ? "..." : ""}
                </p>
              </article>
            ))
        )}
      </div>
    </section>
  );
}
