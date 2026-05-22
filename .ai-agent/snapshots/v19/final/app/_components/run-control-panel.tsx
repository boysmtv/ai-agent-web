"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

export function RunControlPanel({ runId, canCancel }: { runId: string; canCancel: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState("Queue controls keep replay and cancellation visible to operators.");
  const [busyAction, setBusyAction] = useState("");
  const baseUrl = useMemo(
    () => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "",
    [],
  );

  async function invoke(action: "retry" | "cancel") {
    setBusyAction(action);
    setMessage(action === "retry" ? "Retrying run..." : "Cancelling run...");
    try {
      const response = await fetch(`${baseUrl}/api/runs/${runId}/${action}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? `Unable to ${action} run.`);
      }
      if (action === "retry" && payload.run?.id) {
        router.push(`/runs/${payload.run.id}`);
      } else {
        router.refresh();
      }
      setMessage(action === "retry" ? `Queued retry as ${payload.run?.id}.` : `Run ${payload.run?.status ?? "cancelled"}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : `Unable to ${action} run.`);
    } finally {
      setBusyAction("");
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => invoke("retry")}
          disabled={busyAction !== ""}
          className="rounded-full bg-[var(--night)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {busyAction === "retry" ? "Retrying..." : "Retry run"}
        </button>
        <button
          type="button"
          onClick={() => invoke("cancel")}
          disabled={!canCancel || busyAction !== ""}
          className="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-900 disabled:opacity-60"
        >
          {busyAction === "cancel" ? "Cancelling..." : "Cancel run"}
        </button>
      </div>
      <p className="text-sm text-[var(--muted)]">{message}</p>
    </div>
  );
}
