import Link from "next/link";
import { notFound } from "next/navigation";

import { AppShell } from "../../../_components/app-shell";
import { InfoPill, Section, formatJakartaDateTime, toneFromStatus } from "../../../_components/ui";
import { getVersionDetail } from "../../../_lib/control-plane";
import { requireSession } from "../../../_lib/session";

type VersionDetailPageProps = {
  params: {
    projectId: string;
    version: string;
  };
};

export default async function VersionDetailPage({ params }: VersionDetailPageProps) {
  await requireSession();
  const detail = await getVersionDetail(params.projectId, params.version);
  if (!detail?.version) {
    notFound();
  }

  return (
    <AppShell
      currentPath="/versions"
      eyebrow="Version Detail"
      title={`${detail.project?.name ?? detail.projectId} ${detail.version.version}`}
      subtitle="Review the exact brief, approvals, run evidence, artifacts, testing status, and promotion gate behind one promoted project version."
    >
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_0.95fr]">
        <Section
          title="Version summary"
          description={String(detail.version.summary ?? "No summary available for this project version.")}
          aside={<InfoPill tone={toneFromStatus(String(detail.version.state ?? ""))}>{String(detail.version.state ?? "Unknown")}</InfoPill>}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <article className="app-card-sand p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Source brief</p>
              <p className="mt-2 text-lg font-semibold">{String(detail.brief?.name ?? detail.version.source ?? "--")}</p>
            </article>
            <article className="app-card-sand p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Completion status</p>
              <p className="mt-2 text-lg font-semibold">{String(detail.version.completionStatus ?? "--")}</p>
            </article>
            <article className="app-card-muted p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Created</p>
              <p className="mt-2 text-sm font-medium text-[var(--ink)]">{formatJakartaDateTime(String(detail.version.createdAt ?? ""))}</p>
            </article>
            <article className="app-card-muted p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Manifest active version</p>
              <p className="mt-2 text-sm font-medium text-[var(--ink)]">{detail.manifestActiveVersion || "--"}</p>
            </article>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href={detail.downloadUrl} className="action-button" target="_blank" rel="noreferrer">
              Download snapshot archive
            </a>
            <Link href="/versions" className="secondary-button">
              Back to version ledger
            </Link>
          </div>
        </Section>

        <Section title="Promotion gate" description="Promotion should only look trustworthy when lifecycle, approvals, run evidence, and testing evidence all exist.">
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <InfoPill tone={detail.promotionGate.promotable ? "success" : "warn"}>
                {detail.promotionGate.promotable ? "Promotable" : "Not promotable yet"}
              </InfoPill>
              <InfoPill tone="violet">Run evidence: {detail.promotionGate.runCount}</InfoPill>
              <InfoPill tone="sky">Testing records: {detail.promotionGate.testResultCount}</InfoPill>
            </div>
            {detail.promotionGate.checks.map((check) => (
              <article key={check.id} className="app-card-muted p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="text-base font-semibold">{check.label}</h4>
                  <InfoPill tone={check.passed ? "success" : "warn"}>{check.passed ? "Passed" : "Missing"}</InfoPill>
                </div>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{check.detail}</p>
              </article>
            ))}
          </div>
        </Section>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_1fr]">
        <Section title="Approval history" description="Governed actions tied to this project version should stay visible with human decisions and rationale.">
          <div className="grid gap-3">
            {detail.approvals.length ? (
              detail.approvals.map((approval) => (
                <article key={approval.id} className="app-card-muted p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{approval.approvalType ?? "governance"}</p>
                      <h4 className="mt-2 text-lg font-semibold">{approval.title}</h4>
                    </div>
                    <InfoPill tone={toneFromStatus(approval.status)}>{approval.status}</InfoPill>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{approval.reason}</p>
                </article>
              ))
            ) : (
              <p className="text-sm text-[var(--muted)]">No approval records are attached to this version yet.</p>
            )}
          </div>
        </Section>

        <Section title="Decision trail" description="Reviewer decisions and subsequent approval state changes stay attached here.">
          <div className="grid gap-3">
            {detail.approvalActions.length ? (
              detail.approvalActions.map((action) => (
                <article key={action.id} className="app-card-muted p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h4 className="text-base font-semibold">{action.actor}</h4>
                    <InfoPill tone={toneFromStatus(action.decision)}>{action.decision}</InfoPill>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{action.note || "Decision note not provided."}</p>
                  <p className="mt-2 text-xs text-[var(--muted)]">{formatJakartaDateTime(action.createdAt ?? "")}</p>
                </article>
              ))
            ) : (
              <p className="text-sm text-[var(--muted)]">No reviewer actions are attached yet.</p>
            )}
          </div>
        </Section>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_1fr]">
        <Section title="Run evidence" description="Version confidence should stay connected to concrete execution history.">
          <div className="grid gap-3">
            {detail.runs.length ? (
              detail.runs.map((run) => (
                <article key={run.id} className="app-card-muted p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{run.workflow}</p>
                      <h4 className="mt-2 text-lg font-semibold">{run.name}</h4>
                    </div>
                    <InfoPill tone={toneFromStatus(run.status)}>{run.status}</InfoPill>
                  </div>
                  <p className="mt-2 text-sm text-[var(--muted)]">Phase {run.phase} · Risk {run.risk} · Owner {run.owner}</p>
                </article>
              ))
            ) : (
              <p className="text-sm text-[var(--muted)]">No run evidence is attached to this version yet.</p>
            )}
          </div>
        </Section>

        <Section title="Testing status" description="Every project version should show what testing evidence exists before promotion or restore.">
          <div className="grid gap-3">
            {detail.testResults.length ? (
              detail.testResults.map((result) => (
                <article key={result.id} className="app-card-muted p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h4 className="text-base font-semibold">{result.source}</h4>
                    <InfoPill tone={toneFromStatus(result.status)}>{result.status}</InfoPill>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{result.summary}</p>
                  <p className="mt-2 text-xs text-[var(--muted)]">{formatJakartaDateTime(result.checkedAt)}</p>
                </article>
              ))
            ) : (
              <p className="text-sm text-[var(--muted)]">No testing evidence is attached to this version yet.</p>
            )}
          </div>
        </Section>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_1fr]">
        <Section title="Version artifacts" description="Snapshot-linked artifacts and related files stay inspectable from the same page.">
          <div className="grid gap-3">
            {detail.artifacts.length ? (
              detail.artifacts.map((artifact) => (
                <article key={artifact.id} className="app-card-muted p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h4 className="text-base font-semibold">{artifact.name}</h4>
                    <InfoPill tone={artifact.storageStatus === "mirrored" ? "success" : "warn"}>
                      {artifact.storageStatus ?? "pending"}
                    </InfoPill>
                  </div>
                  <p className="mt-2 break-all text-sm text-[var(--muted)]">{artifact.path}</p>
                </article>
              ))
            ) : (
              <p className="text-sm text-[var(--muted)]">No artifact evidence is attached to this version yet.</p>
            )}
          </div>
        </Section>

        <Section title="Source brief" description="The promoted version should stay tied to one readable brief source.">
          {detail.brief ? (
            <article className="rounded-[1.4rem] border border-[var(--line)] bg-[var(--night)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="text-lg font-semibold text-white">{detail.brief.name}</h4>
                <InfoPill tone="light">{detail.brief.status}</InfoPill>
              </div>
              <pre className="mt-4 max-h-[340px] overflow-auto whitespace-pre-wrap break-words font-['Courier_New',monospace] text-xs leading-6 text-white/85">
                {detail.brief.content}
              </pre>
            </article>
          ) : (
            <p className="text-sm text-[var(--muted)]">No source brief content is attached to this version yet.</p>
          )}
        </Section>
      </div>
    </AppShell>
  );
}
