import { ApprovalQueue } from "../_components/approval-queue";
import { AppShell } from "../_components/app-shell";
import { Section } from "../_components/ui";
import { getApprovals } from "../_lib/control-plane";
import { requireSession } from "../_lib/session";

export default async function ApprovalsPage() {
  await requireSession();
  const approvals = await getApprovals();

  return (
    <AppShell
      currentPath="/approvals"
      eyebrow="Approvals"
      title="Governance and release boundary"
      subtitle="Approval remains configurable per workflow and per phase, so risky actions stay visible and controlled."
    >
      <Section title="Approval queue" description="This is where owners, admins, and reviewers can inspect what is waiting and why.">
        <ApprovalQueue initialApprovals={approvals} />
      </Section>
    </AppShell>
  );
}
