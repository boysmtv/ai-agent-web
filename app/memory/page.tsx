import { AppShell } from "../_components/app-shell";
import { MemorySearchPanel } from "../_components/memory-search-panel";
import { MemoryBrowser } from "../_components/memory-browser";
import { InfoPill, Section } from "../_components/ui";
import { searchScopes } from "../_data/platform";
import { getMemoryCards } from "../_lib/control-plane";
import { requireSession } from "../_lib/session";

export default async function MemoryPage() {
  await requireSession();
  const memoryCards = await getMemoryCards();

  return (
    <AppShell
      currentPath="/memory"
      eyebrow="Memory"
      title="Project memory and search surface"
      subtitle="Memory is what lets AI-Agent understand what it already built, changed, and versioned before making the next modification."
    >
      <Section
        title="Search scopes"
        description="Search should cover symbols, workflow history, architecture decisions, and semantic project context."
        aside={<InfoPill tone="accent">Project-first memory</InfoPill>}
      >
        <div className="flex flex-wrap gap-2">
          {searchScopes.map((scope) => (
            <InfoPill key={scope}>{scope}</InfoPill>
          ))}
        </div>
      </Section>

      <div className="mt-6">
        <MemorySearchPanel />
      </div>

      <div className="mt-6">
        <MemoryBrowser memoryCards={memoryCards} />
      </div>
    </AppShell>
  );
}
