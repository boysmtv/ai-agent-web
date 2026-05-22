export function PageLoading({ title = "Loading workspace surface..." }: { title?: string }) {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-transparent"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex flex-col items-center gap-4">
        <div className="relative h-14 w-14">
          <span className="absolute inset-0 rounded-full border-4 border-sky-100" />
          <span className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-sky-500 border-r-violet-400" />
        </div>
        <p className="rounded-full border border-[var(--line)] bg-white/92 px-4 py-2 text-sm font-medium text-[var(--muted)] shadow-[0_10px_24px_rgba(15,23,42,0.08)]">
          {title}
        </p>
      </div>
    </div>
  );
}
