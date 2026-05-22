import { AccountManager } from "../_components/account-manager";
import { AppShell } from "../_components/app-shell";
import { InfoPill, Section, formatJakartaDateTime } from "../_components/ui";
import { getAccount, requireSession } from "../_lib/control-plane";

export default async function AccountPage() {
  await requireSession();
  const account = await getAccount();

  return (
    <AppShell
      currentPath="/account"
      eyebrow="Account"
      title="Operator account and governance surface"
      subtitle="This page keeps the current operator identity, allowed roles, owned projects, pending approvals, and recent audit activity attached to one database-backed account view."
    >
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_1fr]">
        <div className="grid gap-6">
          <Section
            title="Current operator"
            description="The logged-in account is the identity used when creating projects, publishing briefs, approving decisions, and restoring versions."
            aside={<InfoPill tone={account.account.loggedIn ? "success" : "warn"}>{account.account.loggedIn ? "Session active" : "Signed out"}</InfoPill>}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <article className="app-card-sand p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Name</p>
                <p className="mt-2 text-lg font-semibold">{account.operator.name}</p>
              </article>
              <article className="app-card-sand p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Role</p>
                <p className="mt-2 text-lg font-semibold">{account.operator.role}</p>
              </article>
              <article className="app-card-muted p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Operator ID</p>
                <p className="mt-2 text-sm font-medium text-[var(--ink)]">{account.operator.id}</p>
              </article>
              <article className="app-card-muted p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Last login</p>
                <p className="mt-2 text-sm font-medium text-[var(--ink)]">{formatJakartaDateTime(account.operator.lastLoginAt)}</p>
              </article>
            </div>
          </Section>

          <Section title="Account management" description="Owner and Admin can manage operator accounts, role assignment, activation, and password resets from this surface.">
            <AccountManager accounts={account.accounts} allowedRoles={account.allowedRoles} />
          </Section>
        </div>

        <div className="grid gap-6">
          <Section title="Allowed roles" description="Normal platform governance should stay within the final four-role model.">
            <div className="flex flex-wrap gap-2">
              {account.allowedRoles.map((role) => (
                <InfoPill key={role} tone="sky">
                  {role}
                </InfoPill>
              ))}
            </div>
          </Section>

          <Section title="Owned projects" description="Projects associated with the current operator stay grouped here for fast access.">
            <div className="grid gap-3">
              {account.ownedProjects.length ? (
                account.ownedProjects.map((project) => (
                  <article key={project.id} className="app-card-muted p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{project.category}</p>
                        <h4 className="mt-2 text-lg font-semibold">{project.name}</h4>
                      </div>
                      <InfoPill tone="violet">{project.version}</InfoPill>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{project.summary}</p>
                  </article>
                ))
              ) : (
                <p className="text-sm text-[var(--muted)]">No project ownership is attached to this operator yet.</p>
              )}
            </div>
          </Section>

          <Section title="Pending approvals" description="Review load should be visible from the same account surface.">
            <div className="grid gap-3">
              {account.pendingApprovals.length ? (
                account.pendingApprovals.map((approval) => (
                  <article key={approval.id} className="app-card-muted p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{approval.approvalType ?? "governance action"}</p>
                        <h4 className="mt-2 text-lg font-semibold">{approval.title}</h4>
                      </div>
                      <InfoPill tone="warn">{approval.status}</InfoPill>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{approval.reason}</p>
                  </article>
                ))
              ) : (
                <p className="text-sm text-[var(--muted)]">No pending approvals for this operator right now.</p>
              )}
            </div>
          </Section>
        </div>
      </div>

      <div className="mt-6">
        <Section title="Recent audit" description="Recent account-tied actions remain visible for attribution and continuity.">
          <div className="grid gap-3">
            {account.recentAudit.length ? (
              account.recentAudit.map((entry) => (
                <article key={entry.id} className="app-card-muted p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{entry.action}</p>
                      <h4 className="mt-2 text-lg font-semibold">{entry.summary}</h4>
                    </div>
                    <InfoPill tone="light">{formatJakartaDateTime(entry.timestamp)}</InfoPill>
                  </div>
                </article>
              ))
            ) : (
              <p className="text-sm text-[var(--muted)]">Recent audit history will appear here after the first governed action.</p>
            )}
          </div>
        </Section>
      </div>
    </AppShell>
  );
}
