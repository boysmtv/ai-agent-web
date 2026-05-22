"use client";

import { useMemo, useState } from "react";

import { InfoPill, InlineLoading } from "./ui";

const INTENT_OPTIONS = [
  { id: "delivery", label: "Build / delivery" },
  { id: "discussion", label: "Discussion / consultation" },
];

type ProjectIntakeAnalysis = {
  name: string;
  slug: string;
  category: string;
  stackId: string;
  stackLabel: string;
  targetPlatform: string;
  primaryGoal: string;
  expectedArtifact: string;
  discussionOnly: boolean;
  capabilities: string[];
  summary: string;
  analysisSummary: string;
  requirementsAnalysis: Record<string, unknown>;
  openQuestions: string[];
  readyForApproval: boolean;
  intent: string;
  masterBrief: string;
};

function formatRequirementLabel(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/\bapi\b/gi, "API")
    .replace(/\bprd\b/gi, "PRD")
    .replace(/\bbrd\b/gi, "BRD")
    .replace(/\bsrs\b/gi, "SRS")
    .replace(/\berd\b/gi, "ERD")
    .replace(/\bui ux\b/gi, "UI/UX")
    .replace(/\bgdpr\b/gi, "GDPR")
    .replace(/\bsoc 2\b/gi, "SOC 2")
    .replace(/\biso 27001\b/gi, "ISO 27001")
    .replace(/\biac\b/gi, "IaC")
    .replace(/\brbac\b/gi, "RBAC")
    .replace(/\s+/g, " ")
    .trim();
}

function renderRequirementValue(value: unknown) {
  if (Array.isArray(value)) {
    return (
      <ul className="mt-2 grid gap-2 text-sm leading-6 text-[var(--muted)]">
        {value.map((item, index) => (
          <li key={`${String(item)}-${index}`} className="rounded-[1rem] border border-[var(--line)] bg-[var(--sand)] px-3 py-2">
            {String(item)}
          </li>
        ))}
      </ul>
    );
  }
  if (typeof value === "boolean") {
    return <p className="mt-2 text-sm font-semibold text-[var(--ink)]">{value ? "Required" : "Optional / later"}</p>;
  }
  if (typeof value === "string") {
    return <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{value}</p>;
  }
  if (value && typeof value === "object") {
    return (
      <div className="mt-3 grid gap-3">
        {Object.entries(value as Record<string, unknown>).map(([childKey, childValue]) => (
          <article key={childKey} className="rounded-[1rem] border border-[var(--line)] bg-[var(--sand)] px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--muted)]">{formatRequirementLabel(childKey)}</p>
            {renderRequirementValue(childValue)}
          </article>
        ))}
      </div>
    );
  }
  return <p className="mt-2 text-sm leading-6 text-[var(--muted)]">Not specified yet.</p>;
}

export function ProjectCreateForm() {
  const baseUrl = useMemo(() => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "", []);
  const [title, setTitle] = useState("");
  const [intent, setIntent] = useState("delivery");
  const [masterBrief, setMasterBrief] = useState("");
  const [analysis, setAnalysis] = useState<ProjectIntakeAnalysis | null>(null);
  const [message, setMessage] = useState("Start with one master brief. AI-Agent will analyze the brief first, then recommend the right project structure before anything is created.");
  const [busy, setBusy] = useState<"analyze" | "create" | "">("");
  const [showFullAnalysis, setShowFullAnalysis] = useState(false);

  async function runAnalysis(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("analyze");
    setMessage("AI-Agent is analyzing the master brief...");
    try {
      const response = await fetch(`${baseUrl}/api/projects/analyze`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          master_brief: masterBrief,
          intent,
        }),
      });
      const payload = (await response.json()) as { analysis?: ProjectIntakeAnalysis; detail?: string };
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to analyze the master brief.");
      }
      setAnalysis(payload.analysis ?? null);
      setShowFullAnalysis(false);
      setMessage(payload.analysis?.readyForApproval ? "Analysis is ready. Review the recommendation, then create the project draft." : "Analysis found open questions. Review the recommendations before creating the project.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to analyze the master brief.");
      setAnalysis(null);
    } finally {
      setBusy("");
    }
  }

  async function createProjectFromAnalysis() {
    if (!analysis) {
      return;
    }
    setBusy("create");
    setMessage("Creating project draft from the analyzed brief...");
    try {
      const response = await fetch(`${baseUrl}/api/projects`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: analysis.name,
          slug: analysis.slug,
          intent: analysis.intent,
          master_brief: analysis.masterBrief,
          analysis_summary: analysis.analysisSummary,
          open_questions: analysis.openQuestions,
          workspace: "Shared Delivery Workspace",
          category: analysis.category,
          stack_id: analysis.stackId,
          target_platform: analysis.targetPlatform,
          primary_goal: analysis.primaryGoal,
          summary: analysis.summary,
          initial_brief_summary: analysis.masterBrief,
          reviewer: "Reviewer",
          expected_artifact: analysis.expectedArtifact,
          discussion_only: analysis.discussionOnly,
          capabilities: analysis.capabilities,
        }),
      });
      const payload = (await response.json()) as { project?: { id?: string; name?: string }; detail?: string };
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to create project.");
      }
      setMessage(`Saved ${payload.project?.name ?? analysis.name} as the active project draft. Continue in Brief Studio for review, approval, and the first run.`);
      if (payload.project?.id) {
        window.location.assign(`/projects/${payload.project.id}`);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create project.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="grid gap-5">
      <form onSubmit={runAnalysis} className="grid gap-5">
        <div className="grid gap-4 rounded-[1.6rem] border border-[var(--line)] bg-[var(--mist)] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--muted)]">Step 1 · Master brief</p>
          <div className="grid gap-4 md:grid-cols-[1fr_220px]">
            <label className="grid gap-2">
              <span className="text-sm font-medium text-[var(--muted)]">Optional project title</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Example: Partner Onboarding API"
                className="field-shell"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium text-[var(--muted)]">Intent</span>
              <select value={intent} onChange={(event) => setIntent(event.target.value)} className="field-shell">
                {INTENT_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="grid gap-2">
            <span className="text-sm font-medium text-[var(--muted)]">Master brief</span>
            <textarea
              value={masterBrief}
              onChange={(event) => setMasterBrief(event.target.value)}
              rows={12}
              placeholder="Explain what should be built, reviewed, or discussed. Include target output, scope, constraints, and anything AI-Agent must not misunderstand."
              className="field-shell min-h-[18rem] font-['Courier_New',monospace]"
            />
          </label>
          <article className="rounded-[1.2rem] border border-[var(--line)] bg-white/80 p-4 text-sm text-[var(--muted)]">
            <p className="font-medium text-[var(--ink)]">Why this flow is simpler</p>
            <p className="mt-2">
              You do not need to fill category, stack, artifact, or pipeline metadata manually. AI-Agent reads the brief first, then recommends the structure before the project is created.
            </p>
          </article>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy !== ""} className="action-button disabled:opacity-60">
              {busy === "analyze" ? <InlineLoading label="Analyzing brief..." /> : "Analyze master brief"}
            </button>
            <p className="text-sm text-[var(--muted)]">{message}</p>
          </div>
        </div>
      </form>

      {analysis ? (
        <div className="grid gap-5">
          <div className="grid gap-4 rounded-[1.6rem] border border-[var(--line)] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--muted)]">Step 2 · AI-Agent recommendation</p>
                <h4 className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[var(--ink)]">{analysis.name}</h4>
              </div>
              <div className="flex flex-wrap gap-2">
                <InfoPill tone={analysis.readyForApproval ? "success" : "warn"}>
                  {analysis.readyForApproval ? "Ready for approval path" : "Needs clarification"}
                </InfoPill>
                <InfoPill tone="sky">{analysis.stackLabel}</InfoPill>
              </div>
            </div>
            <p className="mt-2 text-sm leading-7 text-[var(--muted)]">{analysis.analysisSummary}</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <article className="app-card-sand p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Slug</p>
                <p className="mt-2 text-sm font-semibold text-[var(--ink)]">{analysis.slug}</p>
              </article>
              <article className="app-card-sand p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Category</p>
                <p className="mt-2 text-sm font-semibold text-[var(--ink)]">{analysis.category}</p>
              </article>
              <article className="app-card-sand p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Target platform</p>
                <p className="mt-2 text-sm font-semibold text-[var(--ink)]">{analysis.targetPlatform}</p>
              </article>
              <article className="app-card-sand p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Expected output</p>
                <p className="mt-2 text-sm font-semibold text-[var(--ink)]">{analysis.expectedArtifact}</p>
              </article>
            </div>
            <article className="rounded-[1.2rem] border border-[var(--line)] bg-[var(--sand)] p-4 text-sm leading-6 text-[var(--muted)]">
              <p className="font-medium text-[var(--ink)]">Detected scope summary</p>
              <p className="mt-2">{analysis.summary}</p>
            </article>
            <div className="flex flex-wrap gap-2">
              {analysis.capabilities.map((capability) => (
                <InfoPill key={capability} tone="violet">
                  {capability}
                </InfoPill>
              ))}
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
            <article className="rounded-[1.6rem] border border-[var(--line)] bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--muted)]">Open questions</p>
              <div className="mt-4 grid gap-3">
                {analysis.openQuestions.length ? (
                  analysis.openQuestions.map((question) => (
                    <article key={question} className="rounded-[1.2rem] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                      {question}
                    </article>
                  ))
                ) : (
                  <article className="rounded-[1.2rem] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                    No blocking ambiguity detected from the current master brief.
                  </article>
                )}
              </div>
            </article>

            <article className="rounded-[1.6rem] border border-[var(--line)] bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--muted)]">Next business flow</p>
              <div className="mt-4 grid gap-3">
                {[
                  "Create the project draft from this analysis.",
                  "Review the generated brief in Brief Studio.",
                  "Submit the brief for approval.",
                  "Publish the approved brief.",
                  "Run the pipeline from the published brief.",
                ].map((item) => (
                  <article key={item} className="rounded-[1.2rem] border border-[var(--line)] bg-[var(--sand)] px-4 py-3 text-sm text-[var(--muted)]">
                    {item}
                  </article>
                ))}
              </div>
            </article>
          </div>

          <article className="rounded-[1.6rem] border border-[var(--line)] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--muted)]">Detailed AI-Agent analysis</p>
                <h5 className="mt-2 text-xl font-semibold tracking-[-0.03em] text-[var(--ink)]">
                  Requirement engineering before project materialization
                </h5>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <InfoPill tone="sky">Brief-first discovery</InfoPill>
                <button
                  type="button"
                  onClick={() => setShowFullAnalysis((current) => !current)}
                  className="secondary-button"
                >
                  {showFullAnalysis ? "Hide full analysis" : "Show full analysis"}
                </button>
              </div>
            </div>
            <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
              Start from the summary, recommendation, and open questions. Open the full requirement matrix only when you need to inspect the deeper AI analysis before approval.
            </p>
            {showFullAnalysis ? (
              <div className="mt-5 grid gap-4">
                {Object.entries(analysis.requirementsAnalysis || {}).map(([sectionKey, sectionValue]) => (
                  <article key={sectionKey} className="rounded-[1.2rem] border border-[var(--line)] bg-[var(--mist)] px-4 py-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--muted)]">
                      {formatRequirementLabel(sectionKey)}
                    </p>
                    {renderRequirementValue(sectionValue)}
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {Object.entries(analysis.requirementsAnalysis || {})
                  .slice(0, 6)
                  .map(([sectionKey, sectionValue]) => (
                    <article key={sectionKey} className="rounded-[1.2rem] border border-[var(--line)] bg-[var(--mist)] px-4 py-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--muted)]">
                        {formatRequirementLabel(sectionKey)}
                      </p>
                      {renderRequirementValue(sectionValue)}
                    </article>
                  ))}
              </div>
            )}
          </article>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={busy !== ""} onClick={createProjectFromAnalysis} className="action-button disabled:opacity-60">
              {busy === "create" ? <InlineLoading label="Saving draft..." /> : "Create or continue project draft"}
            </button>
            <button
              type="button"
              disabled={busy !== ""}
              onClick={() => setAnalysis(null)}
              className="secondary-button disabled:opacity-60"
            >
              Revise master brief first
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
