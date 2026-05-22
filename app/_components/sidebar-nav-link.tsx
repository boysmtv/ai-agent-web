"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type SidebarNavLinkProps = {
  href: string;
  label: string;
  badge?: string;
  active: boolean;
};

export function SidebarNavLink({ href, label, badge, active }: SidebarNavLinkProps) {
  const pathname = usePathname();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (pathname === href || (href !== "/" && pathname.startsWith(href))) {
      setPending(false);
    }
  }, [href, pathname]);

  return (
    <Link
      href={href}
      onClick={() => {
        if (!active) {
          setPending(true);
        }
      }}
      className={[
        "group flex items-center justify-between rounded-[0.95rem] px-3 py-2.5 text-sm transition",
        active ? "bg-sky-50 text-[var(--ink)]" : "text-[var(--ink)] hover:bg-[var(--mist)]",
      ].join(" ")}
    >
      <span className="flex items-center gap-3">
        <span
          className={[
            "h-2.5 w-2.5 rounded-full transition",
            active ? "bg-sky-500" : "bg-[var(--line-strong)] group-hover:bg-sky-300",
          ].join(" ")}
        />
        <span className={active ? "font-semibold" : "font-medium"}>{label}</span>
      </span>
      <span className="flex items-center gap-2">
        {badge ? (
          <span
            className={
              active
                ? "rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)]"
                : "rounded-full bg-[var(--mist)] px-2.5 py-1 text-[11px] font-semibold text-[var(--muted)]"
            }
          >
            {badge}
          </span>
        ) : null}
        {pending ? (
          <span className="relative inline-flex h-4 w-4">
            <span className="absolute inset-0 rounded-full border-2 border-sky-100" />
            <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-sky-500" />
          </span>
        ) : null}
      </span>
    </Link>
  );
}
