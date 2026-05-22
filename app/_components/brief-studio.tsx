"use client";

import { useMemo, useState } from "react";

import type { BriefRecord } from "../_lib/control-plane";
import { compareBriefNamesDescending, formatJakartaDateTime, InfoPill, InlineLoading, PaginationControls } from "./ui";

type BriefStudioProps = {
  projectId: string;
  projectPath: string;
  briefs: BriefRecord[];
};

export function BriefStudio({ projectId, projectPath, briefs }: BriefStudioProps) {
  const [items, setItems] = useState(briefs);
  const [page, setPage] = useState(1);
  const [selectedName, setSelectedName] = useState(briefs[0]?.name ?? "");
  const [content, setContent] = useState(briefs[0]?.content ?? "# brief.md\n");
  const [newBriefContent, setNewBriefContent] = useState("# New brief\n\nDescribe the next version delta here.\n");
  const [fromBrief, setFromBrief] = useState(briefs[0]?.name ?? "");
  const [toBrief, setToBrief] = useState(briefs[1]?.name ?? briefs[0]?.name ?? "");
  const [diffLines, setDiffLines] = useState<string[]>([]);
  const [diffSummary, setDiffSummary] = useState("");
  const [message, setMessage] = useState("Author baseline briefs here, then run the pipeline from the selected version source.");
  const [busy, setBusy] = useState("");

  const baseUrl = useMemo(
    () => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "",
    [],
  );

  const selectedBrief = items.find((item) => item.name === selectedName) ?? null;
  const editable = selectedBrief?.status === "draft";
  const reviewable = selectedBrief?.status === "draft";
  const publishable = selectedBrief?.status === "approved";
  const nextBriefName = useMemo(() => {
    const highestVersion = items.reduce((current, item) => {
      if (item.name === "brief.md") {
        return Math.max(current, 1);
      }
      const match = item.name.match(/brief\.v(\d+)\.md$/i);
      return match ? Math.max(current, Number.parseInt(match[1] ?? "1", 10)) : current;
    }, 1);
    return `brief.v${highestVersion + 1}.md`;
  }, [items]);
  const sortedItems = useMemo(
    () => [...items].sort((left, right) => compareBriefNamesDescending(left.name, right.name)),
    [items],
  );
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(sortedItems.length / pageSize));
  const pagedItems = sortedItems.slice((page - 1) * pageSize, page * pageSize);

  function refreshSelected(brief: BriefRecord) {
    setSelectedName(brief.name);
    setContent(brief.content);
  }

  async function saveSelected() {
    if (!selectedName) return;
    setBusy("save");
    setMessage(`Saving ${selectedName}...`);
    try {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/briefs/${selectedName}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to update brief.");
      }
      const next = items.map((item) => (item.name === selectedName ? payload.brief : item));
      setItems(next);
      setMessage(`Saved ${selectedName}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update brief.");
    } finally {
      setBusy("");
    }
  }

  async function createBrief() {
    setBusy("create");
    setMessage(`Creating ${nextBriefName}...`);
    try {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/briefs`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nextBriefName, content: newBriefContent }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to create brief.");
      }
      const next = [...items, payload.brief];
      setItems(next);
      setPage(1);
      refreshSelected(payload.brief);
      setFromBrief(payload.brief.name);
      setToBrief(payload.brief.name);
      setMessage(`Created ${payload.brief.name}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create brief.");
    } finally {
      setBusy("");
    }
  }

  async function loadDiff() {
    if (!fromBrief || !toBrief) return;
    setBusy("diff");
    setMessage(`Comparing ${fromBrief} to ${toBrief}...`);
    try {
      const query = new URLSearchParams({ from_brief: fromBrief, to_brief: toBrief });
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/briefs/diff?${query.toString()}`, {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to compare briefs.");
      }
      setDiffLines(payload.diff ?? []);
      setDiffSummary(`+${payload.summary.additions} / -${payload.summary.removals} / ${payload.summary.changed} changed line(s)`);
      setMessage(`Compared ${fromBrief} to ${toBrief}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to compare briefs.");
    } finally {
      setBusy("");
    }
  }

  async function runSelected() {
    if (!selectedName) return;
    if (selectedBrief?.status !== "published") {
      setMessage(`Publish ${selectedName} before launching the pipeline.`);
      return;
    }
    setBusy("run");
    setMessage(`Launching pipeline for ${selectedName}...`);
    try {
      const problemFile = selectedBrief?.path ?? `${projectPath}/brief/${selectedName}`;
      const response = await fetch(`${baseUrl}/api/runs`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_dir: projectPath,
          problem_file: problemFile,
          config_file: "config/system.mytest.toml",
          runner_mode: "docker",
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to launch pipeline.");
      }
      setMessage(`Queued ${payload.run?.id} from ${selectedName}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to launch pipeline.");
    } finally {
      setBusy("");
    }
  }

  async function publishSelected() {
    if (!selectedName) return;
    setBusy("publish");
    setMessage(`Publishing ${selectedName}...`);
    try {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/briefs/${selectedName}/publish`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to publish brief.");
      }
      const next = items.map((item) => (item.name === selectedName ? payload.brief : item));
      setItems(next);
      setMessage(`Published ${selectedName}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to publish brief.");
    } finally {
      setBusy("");
    }
  }

  async function submitForReview() {
    if (!selectedName) return;
    setBusy("review");
    setMessage(`Submitting ${selectedName} for review...`);
    try {
      const response = await fetch(`${baseUrl}/api/projects/${projectId}/briefs/${selectedName}/submit-review`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to submit brief for review.");
      }
      const next = items.map((item) => (item.name === selectedName ? payload.brief : item));
      setItems(next);
      setMessage(`Submitted ${selectedName} for review.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to submit brief for review.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
        <div className="grid gap-3 rounded-[1.5rem] border border-[var(--line)] bg-[var(--sand)] p-4">
          <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Available briefs</p>
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
            <span>{sortedItems.length} brief record(s)</span>
            <PaginationControls
              page={page}
              pageCount={pageCount}
              onPrevious={() => setPage((current) => Math.max(1, current - 1))}
              onNext={() => setPage((current) => Math.min(pageCount, current + 1))}
            />
          </div>
          {pagedItems.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => refreshSelected(item)}
              className={`rounded-[1.2rem] border px-4 py-3 text-left transition ${
                item.name === selectedName
                  ? "border-[var(--accent-ink)] bg-white shadow-[0_10px_24px_rgba(17,24,39,0.08)]"
                  : "border-[var(--line)] bg-white/60"
              }`}
            >
              <p className="text-sm font-semibold text-[var(--ink)]">{item.name}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">Project version {item.targetVersion}</p>
            </button>
          ))}
        </div>

        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <InfoPill tone="accent">Project version {selectedBrief?.targetVersion ?? "v1"}</InfoPill>
            <InfoPill>{selectedBrief?.status ?? "draft"}</InfoPill>
            <InfoPill>{formatJakartaDateTime(selectedBrief?.updatedAt)}</InfoPill>
            {selectedBrief?.updatedBy ? <InfoPill>{selectedBrief.updatedBy}</InfoPill> : null}
          </div>
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            rows={18}
            disabled={!editable}
            className="rounded-[1.6rem] border border-[var(--line)] bg-white px-4 py-4 font-['Courier_New',monospace] text-sm outline-none"
          />
          {!editable ? (
            <div className="rounded-[1.2rem] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Only draft briefs remain editable. Published, executed, and superseded briefs stay read-only.
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={saveSelected}
              disabled={!selectedName || busy !== "" || !editable}
              className="rounded-full bg-[var(--night)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {busy === "save" ? <InlineLoading label="Saving..." /> : "Save brief"}
            </button>
            <button
              type="button"
              onClick={submitForReview}
              disabled={!selectedName || busy !== "" || !reviewable}
              className="rounded-full border border-[var(--line)] bg-[var(--sand)] px-4 py-2 text-sm font-medium text-[var(--ink)] disabled:opacity-60"
            >
              {busy === "review" ? <InlineLoading label="Submitting..." /> : "Submit for review"}
            </button>
            <button
              type="button"
              onClick={publishSelected}
              disabled={!selectedName || busy !== "" || !publishable}
              className="rounded-full border border-[var(--line)] bg-white px-4 py-2 text-sm font-medium text-[var(--ink)] disabled:opacity-60"
            >
              {busy === "publish" ? <InlineLoading label="Publishing..." /> : "Publish brief"}
            </button>
            <button
              type="button"
              onClick={runSelected}
              disabled={!selectedName || busy !== "" || selectedBrief?.status !== "published"}
              className="rounded-full bg-[var(--highlight)] px-4 py-2 text-sm font-medium text-[var(--ink)] disabled:opacity-60"
            >
              {busy === "run" ? <InlineLoading label="Launching..." /> : "Run selected brief"}
            </button>
            <p className="text-sm text-[var(--muted)]">{message}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="grid gap-4 rounded-[1.5rem] border border-[var(--line)] bg-[var(--mist)] p-5">
          <div>
            <h4 className="text-xl font-semibold">Create next brief</h4>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">A new brief always follows the next project version in sequence. Random or out-of-order version names are blocked.</p>
          </div>
          <input
            value={nextBriefName}
            readOnly
            className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm outline-none"
          />
          <textarea
            value={newBriefContent}
            onChange={(event) => setNewBriefContent(event.target.value)}
            rows={8}
            className="rounded-[1.4rem] border border-[var(--line)] bg-white px-4 py-3 font-['Courier_New',monospace] text-sm outline-none"
          />
          <button
            type="button"
            onClick={createBrief}
            disabled={busy !== ""}
            className="justify-self-start rounded-full bg-[var(--night)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {busy === "create" ? <InlineLoading label="Creating..." /> : "Create brief"}
          </button>
        </div>

        <div className="grid gap-4 rounded-[1.5rem] border border-[var(--line)] bg-[var(--sand)] p-5">
          <div>
            <h4 className="text-xl font-semibold">Brief diff and version compare</h4>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">Operators should see exactly what changed before running the next version.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <select
              value={fromBrief}
              onChange={(event) => setFromBrief(event.target.value)}
              className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm outline-none"
            >
              {sortedItems.map((item) => (
                <option key={`from-${item.name}`} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
            <select
              value={toBrief}
              onChange={(event) => setToBrief(event.target.value)}
              className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm outline-none"
            >
              {sortedItems.map((item) => (
                <option key={`to-${item.name}`} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={loadDiff}
            disabled={busy !== ""}
            className="justify-self-start rounded-full bg-[var(--night)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {busy === "diff" ? <InlineLoading label="Comparing..." /> : "Compare briefs"}
          </button>
          {diffSummary ? <p className="text-sm text-[var(--muted)]">{diffSummary}</p> : null}
          <div className="max-h-[320px] overflow-auto rounded-[1.4rem] border border-[var(--line)] bg-[var(--night)] p-4 font-['Courier_New',monospace] text-xs text-white/85">
            {diffLines.length ? (
              diffLines.map((line, index) => (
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
              <p className="text-white/55">No diff loaded yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
