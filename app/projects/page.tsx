import { AppShell } from "../_components/app-shell";
import { InfoPill, Section } from "../_components/ui";
import { ProjectsBrowser } from "../_components/projects-browser";
import { getProjects } from "../_lib/control-plane";
import { requireSession } from "../_lib/session";
import Link from "next/link";

export default async function ProjectsPage() {
  await requireSession();
  const projects = await getProjects();

  return (
    <AppShell
      currentPath="/projects"
      eyebrow="Projects"
      title="Project inventory"
      subtitle="A simpler workspace-first view: pick a project, then inspect its brief, approval, run, version, and artifact detail inside that project."
    >
      <div className="grid items-start gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <Section
          title="Tracked delivery surfaces"
          description="Keep the tracked projects flat and easy to scan. Open the project itself for its brief, version, run, artifact, and code detail."
          aside={<InfoPill tone="accent">{projects.length} tracked projects</InfoPill>}
        >
          <ProjectsBrowser projects={projects} />
        </Section>

        <Section title="Project intake flow" description="Start from one master brief, let AI-Agent analyze it, then continue the same project through approval and delivery.">
          <div className="grid gap-4">
            <article className="app-card-sand p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Recommended flow</p>
              <ol className="mt-3 grid gap-3 text-sm leading-6 text-[var(--muted)]">
                <li>1. Submit one master brief.</li>
                <li>2. Review AI-Agent analysis and create or continue the same project.</li>
                <li>3. Move through brief review, approval, publish, and run inside that project.</li>
              </ol>
            </article>
            <article className="app-card-muted p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">Hierarchy</p>
              <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
                Workspace → Project → Brief → Approval → Run → Project version → Artifact
              </p>
            </article>
            <Link href="/projects/new" className="action-button justify-self-start">
              Open create project page
            </Link>
          </div>
        </Section>
      </div>
    </AppShell>
  );
}
