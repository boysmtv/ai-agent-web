import { AppShell } from "../../_components/app-shell";
import { ProjectCreateForm } from "../../_components/project-create-form";
import { InfoPill, Section } from "../../_components/ui";
import { requireSession } from "../../_lib/control-plane";

export default async function NewProjectPage() {
  await requireSession();
  const hierarchyItems = [
    "Master brief → AI analysis",
    "AI analysis → Project draft",
    "Project draft → Brief review",
    "Brief review → Approval",
    "Approval → Run",
    "Run → Project version",
    "Project version → Artifact",
  ];
  const intakeGateItems = [
    "One brief should be enough to infer project type and stack",
    "AI-Agent should show analysis before any project folder is created",
    "Discussion-only briefs should stay approval-first without pipeline pressure",
    "Operator should only confirm or revise, not fill long metadata forms",
  ];

  return (
    <AppShell
      currentPath="/projects"
      eyebrow="Create Project"
      title="Start from one master brief"
      subtitle="Keep project intake simple: submit one brief, let AI-Agent analyze the intent and recommended stack, then confirm the recommendation before the draft project is created."
    >
      <div className="grid items-start gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <Section
          title="Master brief intake"
          description="AI-Agent should understand the brief first, recommend the right project direction, then create the draft workspace and baseline brief from that analysis."
          aside={<InfoPill tone="accent">Brief first</InfoPill>}
        >
          <ProjectCreateForm />
        </Section>

        <div className="grid gap-6">
          <Section title="Hierarchy before pipeline" description="The operator path should stay simple before AI-Agent starts changing code.">
            <div className="masonry-grid">
              {hierarchyItems.map((item) => (
                <article key={item} className="masonry-item rounded-[1.2rem] border border-[var(--line)] bg-white p-4 text-sm font-medium leading-6 text-[var(--ink)]">
                  {item}
                </article>
              ))}
            </div>
          </Section>

          <Section title="What gets created" description="The control plane should only create the project after the brief has been interpreted into a clear recommendation.">
            <div className="grid gap-3">
            {[
              "`brief/brief.md` as the v1 source of truth",
              "`final/` as the active project root",
              "`.ai-agent/memory/` for project knowledge",
              "`.ai-agent/version_manifest.json` for version progression",
            ].map((item) => (
              <article key={item} className="rounded-[1.3rem] border border-[var(--line)] bg-[var(--sand)] p-4 font-['Courier_New',monospace] text-sm text-[var(--muted)]">
                {item}
              </article>
            ))}
            </div>
          </Section>

          <Section title="Intake quality gate" description="A good intake should reduce operator typing and let AI-Agent infer the rest from the brief.">
            <div className="masonry-grid">
              {intakeGateItems.map((item) => (
                <article key={item} className="masonry-item rounded-[1.2rem] border border-[var(--line)] bg-white p-4 text-sm leading-6 text-[var(--muted)]">
                  {item}
                </article>
              ))}
            </div>
          </Section>
        </div>
      </div>
    </AppShell>
  );
}
