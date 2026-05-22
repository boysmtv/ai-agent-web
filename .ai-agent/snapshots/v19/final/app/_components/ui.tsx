import type { ReactNode } from "react";
import Link from "next/link";

type InfoTone = "light" | "dark" | "accent" | "success" | "warn" | "danger" | "sky" | "violet";

export function Section({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="app-card p-5 lg:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className="text-2xl font-semibold tracking-[-0.04em] text-[var(--ink)]">{title}</h3>
          {description ? <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--muted)]">{description}</p> : null}
        </div>
        {aside}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function MetricCard({
  label,
  value,
  detail,
  tone = "sky",
}: {
  label: string;
  value: string;
  detail: string;
  tone?: Extract<InfoTone, "sky" | "success" | "warn" | "accent" | "violet">;
}) {
  const accents: Record<string, { bar: string; value: string }> = {
    sky: { bar: "from-sky-400/55 via-sky-300/25 to-transparent", value: "text-sky-900" },
    success: { bar: "from-emerald-400/55 via-emerald-300/20 to-transparent", value: "text-emerald-900" },
    warn: { bar: "from-amber-400/55 via-orange-300/20 to-transparent", value: "text-amber-900" },
    accent: { bar: "from-rose-300/55 via-orange-200/20 to-transparent", value: "text-rose-900" },
    violet: { bar: "from-violet-400/55 via-fuchsia-300/18 to-transparent", value: "text-violet-900" },
  };

  return (
    <article className="app-card relative p-4">
      <span className="metric-orb" />
      <span className={`absolute inset-x-4 top-0 h-1 rounded-full bg-gradient-to-r ${accents[tone].bar}`} />
      <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{label}</p>
      <p className={`mt-3 text-3xl font-semibold tracking-[-0.05em] ${accents[tone].value}`}>{value}</p>
      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{detail}</p>
    </article>
  );
}

export function InfoPill({ children, tone = "light" }: { children: ReactNode; tone?: InfoTone }) {
  const toneClass: Record<InfoTone, string> = {
    light: "border border-[var(--line)] bg-white/95 text-[var(--muted)]",
    dark: "bg-[var(--night)] text-white",
    accent: "bg-[var(--highlight)] text-[var(--ink)]",
    success: "bg-emerald-100 text-emerald-900 border border-emerald-200",
    warn: "bg-amber-100 text-amber-900 border border-amber-200",
    danger: "bg-rose-100 text-rose-900 border border-rose-200",
    sky: "bg-sky-100 text-sky-900 border border-sky-200",
    violet: "bg-violet-100 text-violet-900 border border-violet-200",
  };

  return <span className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-medium ${toneClass[tone]}`}>{children}</span>;
}

export function InlineSpinner({ size = "sm" }: { size?: "sm" | "md" }) {
  const dimension = size === "md" ? "h-5 w-5" : "h-4 w-4";
  const border = size === "md" ? "border-2.5" : "border-2";
  return (
    <span className={`relative inline-flex ${dimension}`} aria-hidden="true">
      <span className={`absolute inset-0 rounded-full ${border} border-sky-100`} />
      <span className={`absolute inset-0 animate-spin rounded-full ${border} border-transparent border-t-sky-500 border-r-violet-400`} />
    </span>
  );
}

export function InlineLoading({
  label = "Loading...",
  size = "sm",
}: {
  label?: string;
  size?: "sm" | "md";
}) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-current" aria-live="polite" aria-busy="true">
      <InlineSpinner size={size} />
      <span>{label}</span>
    </span>
  );
}

export function extractVersionNumber(value: string) {
  const match = String(value).toLowerCase().match(/\bv(\d+)\b/);
  if (match) {
    return Number.parseInt(match[1] ?? "0", 10);
  }
  if (String(value).toLowerCase() === "brief.md") {
    return 1;
  }
  return 0;
}

export function compareBriefNamesDescending(left: string, right: string) {
  const leftVersion = String(left).toLowerCase() === "brief.md" ? 1 : extractVersionNumber(left);
  const rightVersion = String(right).toLowerCase() === "brief.md" ? 1 : extractVersionNumber(right);
  if (leftVersion !== rightVersion) {
    return rightVersion - leftVersion;
  }
  return right.localeCompare(left);
}

export function compareVersionLabelsDescending(left: string, right: string) {
  const leftVersion = extractVersionNumber(left);
  const rightVersion = extractVersionNumber(right);
  if (leftVersion !== rightVersion) {
    return rightVersion - leftVersion;
  }
  return right.localeCompare(left);
}

export function PaginationControls({
  page,
  pageCount,
  onPrevious,
  onNext,
}: {
  page: number;
  pageCount: number;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
      <button
        type="button"
        onClick={onPrevious}
        disabled={page <= 1}
        className="secondary-button disabled:opacity-50"
      >
        Previous
      </button>
      <span>
        Page {page} / {pageCount}
      </span>
      <button
        type="button"
        onClick={onNext}
        disabled={page >= pageCount}
        className="secondary-button disabled:opacity-50"
      >
        Next
      </button>
    </div>
  );
}

export function TabLink({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      className={
        active
          ? "inline-flex items-center rounded-full border border-sky-200 bg-sky-100 px-4 py-2 text-sm font-semibold text-sky-900"
          : "inline-flex items-center rounded-full border border-[var(--line)] bg-white px-4 py-2 text-sm font-medium text-[var(--muted)] transition hover:border-sky-200 hover:text-[var(--ink)]"
      }
    >
      {label}
    </Link>
  );
}

export function formatJakartaDateTime(value?: string) {
  if (!value) {
    return "No timestamp";
  }
  try {
    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

export function toneFromStatus(value: string): InfoTone {
  const normalized = value.toLowerCase();
  if (normalized.includes("completed") || normalized.includes("approved") || normalized.includes("stable") || normalized.includes("verified")) {
    return "success";
  }
  if (normalized.includes("waiting") || normalized.includes("attention") || normalized.includes("required") || normalized.includes("blocked")) {
    return "warn";
  }
  if (normalized.includes("failed") || normalized.includes("rejected") || normalized.includes("error")) {
    return "danger";
  }
  if (normalized.includes("running") || normalized.includes("live") || normalized.includes("sync")) {
    return "sky";
  }
  if (normalized.includes("active") || normalized.includes("published") || normalized.includes("version")) {
    return "violet";
  }
  return "light";
}

export function humanizeSystemStatus(value: string) {
  const normalized = String(value || "").trim().toLowerCase();
  if (!normalized) {
    return "Unknown";
  }
  if (normalized === "ok") {
    return "Healthy";
  }
  if (normalized === "not_configured") {
    return "Unavailable";
  }
  if (normalized === "degraded") {
    return "Needs attention";
  }
  if (normalized === "disabled") {
    return "Disabled";
  }
  return value.replace(/_/g, " ");
}

export function toneFromSystemStatus(value: string): Extract<InfoTone, "success" | "warn" | "light"> {
  const normalized = String(value || "").trim().toLowerCase();
  if (normalized === "ok") {
    return "success";
  }
  if (normalized === "not_configured" || normalized === "disabled") {
    return "light";
  }
  return "warn";
}
