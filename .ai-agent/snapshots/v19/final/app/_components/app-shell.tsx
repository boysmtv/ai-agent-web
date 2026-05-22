import type { ReactNode } from "react";

import { navItems } from "../_data/platform";
import { SessionIndicator } from "./session-indicator";
import { SidebarNavLink } from "./sidebar-nav-link";

type AppShellProps = {
  currentPath: string;
  title: string;
  subtitle: string;
  eyebrow?: string;
  children: ReactNode;
};

function isActive(currentPath: string, href: string) {
  if (href === "/") {
    return currentPath === "/";
  }
  return currentPath.startsWith(href);
}

export function AppShell({ currentPath, title, subtitle, eyebrow, children }: AppShellProps) {
  const groupedItems = navItems.reduce<Record<string, typeof navItems>>((acc, item) => {
    const section = item.section ?? "Navigation";
    if (!acc[section]) {
      acc[section] = [];
    }
    acc[section].push(item);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      <div className="mx-auto grid min-h-screen max-w-[1680px] gap-5 p-4 lg:grid-cols-[260px_1fr] lg:p-6">
        <aside className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto rounded-[1.6rem] border border-[var(--line)] bg-white p-4 shadow-[0_10px_28px_rgba(15,23,42,0.04)] lg:top-6">
          <div className="flex items-center gap-3 px-1 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-[0.95rem] bg-sky-500 text-white">
              <span className="text-sm font-black tracking-[0.2em]">AI</span>
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-[1.05rem] font-semibold tracking-[-0.04em] text-[var(--ink)]">AI-Agent</h1>
              <p className="mt-1 text-xs text-[var(--muted)]">Engineering runtime</p>
            </div>
          </div>

          <nav className="border-t border-[var(--line)] pt-5">
            {Object.entries(groupedItems).map(([section, items]) => (
              <div key={section} className="grid gap-2 not-first:mt-5">
                <p className="px-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--muted)]">{section}</p>
                <div className="grid gap-1">
                  {items.map((item) => {
                    const active = isActive(currentPath, item.href);
                    return (
                      <SidebarNavLink
                        key={item.href}
                        href={item.href}
                        label={item.label}
                        badge={item.badge}
                        active={active}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        <div className="app-card overflow-hidden">
          <header className="border-b border-[var(--line)] px-5 py-5 lg:px-8">
            <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
              <div>
                {eyebrow ? <p className="text-xs uppercase tracking-[0.28em] text-[var(--muted)]">{eyebrow}</p> : null}
                <h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">{title}</h2>
                <p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--muted)] sm:text-base">{subtitle}</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="rounded-full border border-[var(--line)] bg-white/90 px-4 py-2 text-sm text-[var(--muted)]">Workspace: Core Runtime</div>
                <SessionIndicator />
              </div>
            </div>
          </header>
          <div className="px-5 py-5 lg:px-8 lg:py-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
