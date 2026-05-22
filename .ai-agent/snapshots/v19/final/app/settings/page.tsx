import { AppShell } from "../_components/app-shell";
import { InfoPill, Section } from "../_components/ui";
import { requireSession } from "../_lib/control-plane";

const settingsGroups = [
  {
    title: "Provider Strategy",
    points: ["OpenAI-compatible provider", "Future multi-provider routing", "Cost-aware execution profiles"],
  },
  {
    title: "Runtime Isolation",
    points: [
      "Web stack is Dockerized today",
      "Core AI-Agent should move next toward Docker-reviewable execution while keeping process fallback",
      "No automatic deployment",
    ],
  },
  {
    title: "Template Governance",
    points: [
      "Templates are references, not truth",
      "Adopt only the strong parts after analysis",
      "Update templates when a real implementation proves better",
    ],
  },
  {
    title: "Workflow Configuration",
    points: ["Declarative YAML workflows", "Custom phase composition", "Approval per phase / workflow"],
  },
  {
    title: "Role Governance",
    points: [
      "Owner/Admin/Developer can create projects and author briefs",
      "Owner/Admin/Reviewer can publish briefs and approve actions",
      "Owner/Admin can restore promoted versions",
    ],
  },
];

export default async function SettingsPage() {
  await requireSession();
  return (
    <AppShell
      currentPath="/settings"
      eyebrow="Settings"
      title="Platform controls and execution strategy"
      subtitle="A production version of this page would hold provider, approval, notification, and workflow policy settings."
    >
      <div className="grid gap-6 xl:grid-cols-3">
        {settingsGroups.map((group) => (
          <Section key={group.title} title={group.title} aside={<InfoPill>{group.points.length} controls</InfoPill>}>
            <ul className="space-y-3 text-sm leading-6 text-[var(--muted)]">
              {group.points.map((point) => (
                <li key={point} className="rounded-[1.2rem] border border-[var(--line)] bg-[var(--sand)] px-4 py-3">
                  {point}
                </li>
              ))}
            </ul>
          </Section>
        ))}
      </div>
    </AppShell>
  );
}
