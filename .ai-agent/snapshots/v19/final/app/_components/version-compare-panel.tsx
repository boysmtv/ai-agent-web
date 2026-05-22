"use client";

import { useMemo, useState } from "react";

import type { VersionRecord } from "../_data/platform";
import type { VersionComparePayload } from "../_lib/control-plane";
import { InlineLoading } from "./ui";

const baseUrl = process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "";

export function VersionComparePanel({ versions }: { versions: VersionRecord[] }) {
  const projectIds = Array.from(new Set(versions.map((item) => item.projectId).filter(Boolean))) as string[];
  const [projectId, setProjectId] = useState(projectIds[0] ?? "");
  const versionOptions = useMemo(
    () => versions.filter((item) => item.projectId === projectId),
    [projectId, versions],
  );
  const [fromVersion, setFromVersion] = useState(versionOptions[0]?.version ?? "");
  const [toVersion, setToVersion] = useState(versionOptions[1]?.version ?? versionOptions[0]?.version ?? "");
  const [payload, setPayload] = useState<VersionComparePayload | null>(null);
  const [message, setMessage] = useState("Compare two promoted versions from the same project.");
  const [loading, setLoading] = useState(false);

  async function compare() {
    if (!projectId || !fromVersion || !toVersion) {
      return;
    }
    setLoading(true);
    setMessage("Comparing versions...");
    try {
      const query = new URLSearchParams({ project_id: projectId, from_version: fromVersion, to_version: toVersion });
      const response = await fetch(`${baseUrl}/api/versions/compare?${query.toString()}`, { credentials: "include" });
      const next = (await response.json()) as VersionComparePayload | { detail?: string };
      if (!response.ok) {
        throw new Error("detail" in next ? next.detail ?? "Unable to compare versions." : "Unable to compare versions.");
      }
      setPayload(next as VersionComparePayload);
      setMessage(`Compared ${fromVersion} to ${toVersion}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to compare versions.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        <select
          value={projectId}
          onChange={(event) => {
            const nextProjectId = event.target.value;
            const nextOptions = versions.filter((item) => item.projectId === nextProjectId);
            setProjectId(nextProjectId);
            setFromVersion(nextOptions[0]?.version ?? "");
            setToVersion(nextOptions[1]?.version ?? nextOptions[0]?.version ?? "");
          }}
          className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm outline-none"
        >
          {projectIds.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select value={fromVersion} onChange={(event) => setFromVersion(event.target.value)} className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm outline-none">
          {versionOptions.map((item) => (
            <option key={`from-${item.version}`} value={item.version}>
              {item.version}
            </option>
          ))}
        </select>
        <select value={toVersion} onChange={(event) => setToVersion(event.target.value)} className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm outline-none">
          {versionOptions.map((item) => (
            <option key={`to-${item.version}`} value={item.version}>
              {item.version}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={compare} disabled={loading} className="rounded-full bg-[var(--night)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
          {loading ? <InlineLoading label="Comparing..." /> : "Compare versions"}
        </button>
        <p className="text-sm text-[var(--muted)]">{message}</p>
      </div>
      {payload ? (
        <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
          <article className="rounded-[1.4rem] border border-[var(--line)] bg-[var(--sand)] p-4">
            <h4 className="text-lg font-semibold">Compare summary</h4>
            <p className="mt-3 text-sm text-[var(--muted)]">
              +{payload.summary.additions} / -{payload.summary.removals} / {payload.summary.changed} changed line(s)
            </p>
            <div className="mt-4 grid gap-3 text-sm text-[var(--muted)]">
              <p>From: {String(payload.fromEntry["version_id"] ?? payload.fromVersion)}</p>
              <p>To: {String(payload.toEntry["version_id"] ?? payload.toVersion)}</p>
              <p>Source brief: {String(payload.toEntry["brief_source"] ?? payload.toEntry["source"] ?? "")}</p>
            </div>
          </article>
          <article className="max-h-[340px] overflow-auto rounded-[1.4rem] border border-[var(--line)] bg-[var(--night)] p-4 font-['Courier_New',monospace] text-xs text-white/85">
            {payload.diff.length ? (
              payload.diff.map((line, index) => (
                <div
                  key={`${index}-${line.slice(0, 12)}`}
                  className={`whitespace-pre-wrap ${
                    line.startsWith("+") && !line.startsWith("+++")
                      ? "text-emerald-300"
                      : line.startsWith("-") && !line.startsWith("---")
                        ? "text-rose-300"
                        : "text-white/75"
                  }`}
                >
                  {line}
                </div>
              ))
            ) : (
              <p className="text-white/55">No version diff available yet.</p>
            )}
          </article>
        </div>
      ) : null}
    </div>
  );
}
