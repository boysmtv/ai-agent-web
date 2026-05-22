"use client";

import { useEffect, useMemo, useState } from "react";

import type { RunDetailPayload } from "../_lib/control-plane";
import { InfoPill, toneFromStatus } from "./ui";

type RunLiveViewProps = {
  runId: string;
  initialDetail: RunDetailPayload;
};

function statusTone(status: string) {
  const normalized = status.toLowerCase();
  if (normalized.includes("completed") || normalized.includes("approved")) {
    return "bg-emerald-100 text-emerald-900";
  }
  if (normalized.includes("failed") || normalized.includes("rejected")) {
    return "bg-rose-100 text-rose-900";
  }
  if (normalized.includes("waiting") || normalized.includes("attention")) {
    return "bg-amber-100 text-amber-900";
  }
  return "bg-sky-100 text-sky-900";
}

export function RunLiveView({ runId, initialDetail }: RunLiveViewProps) {
  const [detail, setDetail] = useState<RunDetailPayload>(initialDetail);
  const [connection, setConnection] = useState("connecting");

  const baseUrl = useMemo(
    () => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "",
    [],
  );

  useEffect(() => {
    const eventSource = new EventSource(`${baseUrl}/api/runs/${runId}/events`, { withCredentials: true });

    eventSource.onopen = () => {
      setConnection("live");
    };

    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as RunDetailPayload;
        setDetail(payload);
      } catch {
        setConnection("degraded");
      }
    };

    eventSource.onerror = () => {
      setConnection("offline");
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [baseUrl, runId]);

  const run = detail.run;
  const phaseRail = ["Queued", "Planner", "Coder", "Tester", "Security", "Reviewer", "Release", "Completed"];
  const activePhaseIndex = Math.max(
    phaseRail.findIndex((step) => {
      const current = `${run?.phase ?? ""} ${run?.status ?? ""}`.toLowerCase();
      return current.includes(step.toLowerCase());
    }),
    0,
  );

  if (!run) {
    return (
      <div className="rounded-[1.3rem] border border-[var(--line)] bg-[var(--sand)] p-4 text-sm text-[var(--muted)]">
        Run detail is not available.
      </div>
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
      <section className="app-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-2xl font-semibold tracking-[-0.03em]">Live execution summary</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
              Streaming status, phase, and metadata from the control plane event stream.
            </p>
          </div>
          <span className={`rounded-full px-3 py-2 text-xs font-semibold ${statusTone(connection)}`}>
            {connection === "live" ? "Live sync" : connection}
          </span>
        </div>

        <div className="mt-5 rounded-[1.3rem] border border-[var(--line)] bg-[var(--mist)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Execution rail</p>
              <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                Realtime AI-Agent state lives here: current phase, current status, recent events, and live log tail.
              </p>
            </div>
            <InfoPill tone="sky">{run.status} / {run.phase}</InfoPill>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-4 xl:grid-cols-8">
            {phaseRail.map((step, index) => {
              const isActive = index === activePhaseIndex;
              const isComplete = index < activePhaseIndex;
              return (
                <div
                  key={step}
                  className={[
                    "rounded-[1rem] border px-3 py-3 text-center text-xs font-semibold uppercase tracking-[0.18em]",
                    isActive
                      ? "border-sky-200 bg-sky-100 text-sky-900 shadow-[0_12px_24px_rgba(57,168,255,0.16)]"
                      : isComplete
                        ? "border-emerald-200 bg-emerald-100 text-emerald-900"
                        : "border-[var(--line)] bg-white text-[var(--muted)]",
                  ].join(" ")}
                >
                  {step}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {[
            ["Workflow", run.workflow],
            ["Current Status", run.status],
            ["Phase", run.phase],
            ["Runner", run.runnerMode ?? "historical"],
            ["Owner", run.owner],
            ["Risk", run.risk],
            ["Project Dir", run.projectDir ?? "n/a"],
            ["Problem File", run.problemFile ?? "n/a"],
          ].map(([label, value]) => (
            <article key={label} className="app-card-sand p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{label}</p>
              <p className="mt-2 break-words text-sm font-semibold text-[var(--ink)]">{value}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="app-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-2xl font-semibold tracking-[-0.03em]">Validation and event trace</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
              Runtime evidence should make it obvious whether the run is blocked by validation, waiting on approval, or ready to promote.
            </p>
          </div>
          <span className={`rounded-full px-3 py-2 text-xs font-semibold ${statusTone(detail.validation.status)}`}>
            {detail.validation.status}
          </span>
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
          <article className="app-card-sand p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Validation summary</p>
            <p className="mt-3 text-sm leading-6 text-[var(--ink)]">{detail.validation.summary}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {detail.validation.gaps.length ? (
                detail.validation.gaps.map((gap) => (
                  <span key={gap} className="rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    {gap}
                  </span>
                ))
              ) : (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                  No open validation gaps
                </span>
              )}
            </div>
          </article>

          <article className="app-card-muted p-4">
            <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Event timeline</p>
            <div className="mt-3 grid gap-3">
              {detail.timeline.map((item, index) => (
                <div key={`${item.time}-${index}`} className="grid gap-1 rounded-[1rem] border border-[var(--line)] bg-white px-4 py-3 md:grid-cols-[72px_1fr]">
                  <span className="font-['Courier_New',monospace] text-sm font-semibold text-[var(--accent-ink)]">{item.time}</span>
                  <span className="text-sm text-[var(--muted)]">{item.event}</span>
                </div>
              ))}
            </div>
          </article>
        </div>
      </section>

      <section className="app-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-2xl font-semibold tracking-[-0.03em]">Testing status</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
              Delivery evidence should always show what testing was actually run for this execution path.
            </p>
          </div>
          <span className={`rounded-full px-3 py-2 text-xs font-semibold ${statusTone(detail.testing.status)}`}>
            {detail.testing.status}
          </span>
        </div>

        <div className="mt-5 grid gap-3">
          {detail.testing.records.length ? (
            detail.testing.records.map((record) => (
              <article key={record.id} className="app-card-muted p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="text-base font-semibold">{record.source}</h4>
                  <InfoPill tone={toneFromStatus(record.status)}>{record.status}</InfoPill>
                </div>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{record.summary}</p>
                <p className="mt-2 text-xs text-[var(--muted)]">{record.checkedAt || "No timestamp"}</p>
              </article>
            ))
          ) : (
            <article className="app-card-sand p-4 text-sm text-[var(--muted)]">
              No testing records are attached to this run yet.
            </article>
          )}
        </div>
      </section>

      <section className="app-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-2xl font-semibold tracking-[-0.03em]">Project-type runtime evidence</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
              Output proof should match the project type: Docker URL, backend ports, APK, or runnable bundle.
            </p>
          </div>
          <InfoPill tone="sky">{detail.deliveryEvidence.length} evidence item(s)</InfoPill>
        </div>

        <div className="mt-5 grid gap-3">
          {detail.deliveryEvidence.length ? (
            detail.deliveryEvidence.map((item) => (
              <article key={item.id} className="app-card-muted p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="text-base font-semibold">{item.title}</h4>
                  <InfoPill tone={toneFromStatus(item.status)}>{item.status}</InfoPill>
                </div>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{item.summary}</p>
                {item.url ? <p className="mt-2 break-all text-sm font-medium text-[var(--ink)]">{item.url}</p> : null}
                {item.ports.length ? <p className="mt-2 text-sm text-[var(--muted)]">Ports: {item.ports.join(", ")}</p> : null}
                {item.path ? <p className="mt-2 break-all text-sm text-[var(--muted)]">Path: {item.path}</p> : null}
                {item.downloadUrl ? (
                  <a href={item.downloadUrl} className="action-button mt-4 inline-flex" target="_blank" rel="noreferrer">
                    Download output
                  </a>
                ) : null}
              </article>
            ))
          ) : (
            <article className="app-card-sand p-4 text-sm text-[var(--muted)]">
              No runtime delivery evidence is attached to this run yet.
            </article>
          )}
        </div>
      </section>

      <section className="app-card xl:col-span-2 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-2xl font-semibold tracking-[-0.03em]">Linked artifacts</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
              The control plane should surface which files or generated outputs belong to this run.
            </p>
          </div>
          <span className="rounded-full border border-[var(--line)] bg-[var(--sand)] px-3 py-2 text-xs font-semibold text-[var(--muted)]">
            {detail.artifacts.length} tracked
          </span>
        </div>

        <div className="mt-5 grid gap-3 xl:grid-cols-2">
          {detail.artifacts.map((artifact) => (
            <article key={artifact.id} className="app-card-muted p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold">{artifact.name}</p>
                <InfoPill tone="violet">{artifact.kind}</InfoPill>
              </div>
              <p className="mt-3 break-all text-sm leading-6 text-[var(--muted)]">{artifact.path}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="app-card-dark p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-2xl font-semibold tracking-[-0.03em]">Live log tail</h3>
            <p className="mt-2 text-sm leading-6 text-white/70">
              This shows the latest log lines pushed by the control plane while the run is active.
            </p>
          </div>
          <InfoPill tone={toneFromStatus(run.status)}>{run.status}</InfoPill>
        </div>

        <div className="mt-5 max-h-[440px] overflow-auto rounded-[1.3rem] border border-white/10 bg-black/30 p-4 font-['Courier_New',monospace] text-xs leading-6 text-white/85">
          {detail.logTail.length ? (
            detail.logTail.map((line, index) => (
              <div key={`${index}-${line.slice(0, 20)}`} className="whitespace-pre-wrap break-words">
                {line}
              </div>
            ))
          ) : (
            <p className="text-white/55">No logs yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
