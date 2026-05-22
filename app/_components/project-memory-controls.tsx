"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { InfoPill, InlineLoading } from "./ui";

export function ProjectMemoryControls({
  projectId,
  initialHasChanges,
  initialChangedCount,
  initialImpactedFlowCount,
}: {
  projectId: string;
  initialHasChanges: boolean;
  initialChangedCount: number;
  initialImpactedFlowCount: number;
}) {
  const router = useRouter();
  const baseUrl = useMemo(() => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "", []);
  const [busyAction, setBusyAction] = useState<"" | "refresh-memory" | "auto-refresh">("");
  const [hasChanges, setHasChanges] = useState(initialHasChanges);
  const [changedCount, setChangedCount] = useState(initialChangedCount);
  const [impactedFlowCount, setImpactedFlowCount] = useState(initialImpactedFlowCount);
  const [lastCheckedAt, setLastCheckedAt] = useState<string>("");
  const busyActionRef = useRef<"" | "refresh-memory" | "auto-refresh">("");
  const [message, setMessage] = useState(
    initialHasChanges
      ? "Source drift detected. Auto refresh can rebuild project memory from the latest code."
      : "Project memory is ready. Refresh if you want to rebuild context from the latest repository state.",
  );

  async function refreshChangeSummary() {
    try {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/change-summary`, {
        credentials: "include",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!response.ok) {
        return;
      }
      const payload = (await response.json()) as {
        hasChanges?: boolean;
        changeSet?: { changed_files?: string[] };
        impactAnalysis?: { impactedFlows?: string[] };
      };
      const nextHasChanges = Boolean(payload.hasChanges);
      const nextChangedCount = payload.changeSet?.changed_files?.length ?? 0;
      const nextImpactedFlowCount = payload.impactAnalysis?.impactedFlows?.length ?? 0;
      setHasChanges(nextHasChanges);
      setChangedCount(nextChangedCount);
      setImpactedFlowCount(nextImpactedFlowCount);
      setLastCheckedAt(new Date().toISOString());
      if (busyActionRef.current === "") {
        setMessage(
          nextHasChanges
            ? "Source drift detected. Review impacted flows or auto refresh project memory."
            : "No relevant source drift detected. Project memory is aligned with the latest code.",
        );
      }
    } catch {
      // Keep the existing message; the page still has the last known summary.
    }
  }

  useEffect(() => {
    void refreshChangeSummary();
    const handle = window.setInterval(() => {
      void refreshChangeSummary();
    }, 15000);
    return () => window.clearInterval(handle);
  }, [baseUrl, projectId]);

  async function invoke(action: "refresh-memory" | "auto-refresh") {
    setBusyAction(action);
    busyActionRef.current = action;
    setMessage(action === "refresh-memory" ? "Refreshing project memory..." : "Checking source changes and auto refreshing...");
    const controller = new AbortController();
    const timeoutHandle = window.setTimeout(() => controller.abort(), 45000);
    try {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/${action}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
      });
      const payload = (await response.json()) as { detail?: string; hasChanges?: boolean };
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to update project memory.");
      }
      if (action === "refresh-memory") {
        setMessage("Project memory refreshed from the latest repository state.");
      } else {
        setMessage(
          payload.hasChanges
            ? "Changes detected and project memory refreshed."
            : "No relevant source changes detected. Project memory remains current.",
        );
      }
      await refreshChangeSummary();
      router.refresh();
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setMessage("Project memory refresh is taking too long. The request was stopped so the UI does not stay stuck.");
      } else {
        setMessage(error instanceof Error ? error.message : "Unable to update project memory.");
      }
    } finally {
      window.clearTimeout(timeoutHandle);
      setBusyAction("");
      busyActionRef.current = "";
    }
  }

  return (
    <div className="grid gap-4" data-project-memory-controls="true">
      <div className="flex flex-wrap items-center gap-2">
        <InfoPill tone={hasChanges ? "warn" : "success"}>
          {hasChanges ? "Memory stale" : "Memory current"}
        </InfoPill>
        <InfoPill tone="sky">{changedCount} changed file(s)</InfoPill>
        <InfoPill tone="violet">{impactedFlowCount} impacted flow(s)</InfoPill>
        {lastCheckedAt ? <span className="text-xs text-[var(--muted)]">Last checked {new Date(lastCheckedAt).toLocaleTimeString("id-ID")}</span> : null}
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => invoke("refresh-memory")}
          disabled={busyAction !== ""}
          className="rounded-full bg-[var(--night)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {busyAction === "refresh-memory" ? <InlineLoading label="Refreshing..." /> : "Refresh memory"}
        </button>
        <button
          type="button"
          onClick={() => invoke("auto-refresh")}
          disabled={busyAction !== ""}
          className="rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-900 disabled:opacity-60"
        >
          {busyAction === "auto-refresh" ? <InlineLoading label="Auto refreshing..." /> : "Auto refresh on change"}
        </button>
      </div>
      <p className="text-sm text-[var(--muted)]">{message}</p>
    </div>
  );
}
