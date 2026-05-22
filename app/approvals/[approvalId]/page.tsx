import Link from "next/link";
import { notFound } from "next/navigation";

import { AppShell } from "../../_components/app-shell";
import { InfoPill, Section, formatJakartaDateTime, toneFromStatus } from "../../_components/ui";
import { getApprovalDetail } from "../../_lib/control-plane";
import { requireSession } from "../../_lib/session";

type ApprovalDetailPageProps = {
  params: {
    approvalId: string;
  };
};

export default async function ApprovalDetailPage({ params }: ApprovalDetailPageProps) {
  await requireSession();
  const detail = await getApprovalDetail(params.approvalId);
  if (!detail?.approval) {
    notFound();
  }

  const approval = detail.approval;
  const briefDiff = approval.briefDiff;

  return (
    <AppShell
      currentPath="/approvals"
      eyebrow="Approval Detail"
      title={approval.title}
      subtitle="Review the exact brief, target version, project context, and linked evidence before the approval decision is finalized."
    >
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_0.95fr]">
        <Section
          title="Approval summary"
          description={approval.reason}
          aside={<InfoPill tone={toneFromStatus(approval.status)}>{approval.status}</InfoPill>}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <article className="app-card-sand p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Project</p>
              <p className="mt-2 text-lg font-semibold">{approval.projectName ?? approval.projectId ?? "Workspace"}</p>
              {approval.projectPath ? <p className="mt-2 break-all text-sm text-[var(--muted)]">{approval.projectPath}</p> : null}
            </article>
            <article className="app-card-sand p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Brief and version</p>
              <p className="mt-2 text-lg font-semibold">{approval.briefName ?? "--"}</p>
              <p className="mt-2 text-sm text-[var(--muted)]">
                Current {approval.activeProjectVersion ?? "--"} · Target {approval.targetVersion ?? "--"}
              </p>
            </article>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <InfoPill tone="light">{approval.approvalType ?? "approval"}</InfoPill>
            <InfoPill tone="light">Requested by {approval.requestedBy}</InfoPill>
            {approval.briefStatus ? <InfoPill tone={toneFromStatus(approval.briefStatus)}>{approval.briefStatus}</InfoPill> : null}
            {approval.versionState ? <InfoPill tone={toneFromStatus(approval.versionState)}>{approval.versionState}</InfoPill> : null}
            {approval.testingStatus ? <InfoPill tone={toneFromStatus(approval.testingStatus)}>{approval.testingStatus}</InfoPill> : null}
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/approvals" className="secondary-button">
              Back to approvals
            </Link>
            {approval.projectId ? (
              <Link href={`/projects/${approval.projectId}`} className="action-button">
                Open project
              </Link>
            ) : null}
          </div>
        </Section>

        <Section title="Reviewer summary" description="Open the full project detail only when you need broader context. Start from the change summary here.">
          <article className="app-card-muted p-4">
            <p className="text-sm leading-6 text-[var(--muted)]">{approval.changeSummary ?? approval.projectSummary ?? "No reviewer summary was attached."}</p>
          </article>
          {approval.reviewChecklist?.length ? (
            <article className="app-card-sand mt-4 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Review checklist</p>
              <ul className="mt-3 grid gap-2 text-sm leading-6 text-[var(--muted)]">
                {approval.reviewChecklist.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </article>
          ) : null}
        </Section>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_1fr]">
        <Section title="Brief diff" description="A compact diff view is easier to review here than inside the queue card.">
          {briefDiff?.diff?.length ? (
            <article className="rounded-[1rem] border border-[var(--line)] bg-[var(--night)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-white/60">Brief diff</p>
                  <h4 className="mt-2 text-base font-semibold text-white">
                    {briefDiff.from} → {briefDiff.to}
                  </h4>
                </div>
                <p className="text-xs text-white/70">
                  +{briefDiff.summary.additions} / -{briefDiff.summary.removals} / {briefDiff.summary.changed} changed
                </p>
              </div>
              <div className="mt-4 max-h-[360px] overflow-auto font-['Courier_New',monospace] text-xs text-white/85">
                {briefDiff.diff.map((line, index) => (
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
                ))}
              </div>
            </article>
          ) : (
            <p className="text-sm text-[var(--muted)]">No diff is attached to this approval.</p>
          )}
        </Section>

        <Section title="Brief preview" description="The approver should be able to read the exact brief without opening another surface.">
          {approval.briefContent ? (
            <article className="rounded-[1rem] border border-[var(--line)] bg-[var(--night)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs uppercase tracking-[0.2em] text-white/60">Brief source</p>
                <InfoPill tone="light">{approval.briefPath ?? approval.briefName ?? "brief"}</InfoPill>
              </div>
              <pre className="mt-4 max-h-[360px] overflow-auto whitespace-pre-wrap break-words font-['Courier_New',monospace] text-xs leading-6 text-white/85">
                {approval.briefContent}
              </pre>
            </article>
          ) : (
            <article className="app-card-muted p-4">
              <p className="text-sm leading-6 text-[var(--muted)]">{approval.briefExcerpt ?? "No brief preview is attached to this approval."}</p>
            </article>
          )}
        </Section>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_1fr]">
        <Section title="Linked evidence" description="Only evidence directly tied to the approval should appear here.">
          {approval.relatedArtifacts?.length ? (
            <div className="grid gap-3">
              {approval.relatedArtifacts.map((artifact) => (
                <article key={artifact.id} className="app-card-muted p-4">
                  <p className="font-semibold">{artifact.name}</p>
                  <p className="mt-2 break-all text-sm text-[var(--muted)]">{artifact.path}</p>
                </article>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[var(--muted)]">No linked evidence is attached to this approval.</p>
          )}
        </Section>

        <Section title="Decision history" description="Decision history should stay attached to the approval, not expanded inside the queue list.">
          {detail.actions.length ? (
            <div className="grid gap-3">
              {detail.actions.map((action) => (
                <article key={action.id} className="app-card-muted p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-semibold">{action.actor}</p>
                    <InfoPill tone={toneFromStatus(action.decision)}>{action.decision}</InfoPill>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{action.note || "No note attached."}</p>
                  <p className="mt-2 text-xs text-[var(--muted)]">{formatJakartaDateTime(action.createdAt)}</p>
                </article>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[var(--muted)]">No decision actions are attached yet.</p>
          )}
        </Section>
      </div>
    </AppShell>
  );
}
