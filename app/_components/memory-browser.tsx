"use client";

import { useMemo, useState } from "react";

import type { MemoryRecord } from "../_data/platform";
import { InfoPill, Section } from "./ui";

export function MemoryBrowser({ memoryCards }: { memoryCards: MemoryRecord[] }) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    return memoryCards.filter((card) => {
      const haystack = [card.title, card.scope, card.detail, ...card.tags].join(" ").toLowerCase();
      return !query.trim() || haystack.includes(query.trim().toLowerCase());
    });
  }, [memoryCards, query]);

  return (
    <div className="grid gap-4">
      <label className="grid gap-2 rounded-[1.4rem] border border-[var(--line)] bg-[var(--sand)] p-4 text-sm">
        <span className="font-medium text-[var(--muted)]">Search memory</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by title, detail, or tag"
          className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 outline-none transition focus:border-[var(--accent-ink)]"
        />
      </label>
      <p className="text-sm text-[var(--muted)]">{filtered.length} memory card(s) match the current query.</p>
      <div className="grid gap-4 xl:grid-cols-2">
        {filtered.map((card) => (
          <Section key={card.title} title={card.title} description={card.detail} aside={<InfoPill>{card.scope}</InfoPill>}>
            <div className="flex flex-wrap gap-2">
              {card.tags.map((tag) => (
                <InfoPill key={tag}>{tag}</InfoPill>
              ))}
            </div>
          </Section>
        ))}
      </div>
    </div>
  );
}
