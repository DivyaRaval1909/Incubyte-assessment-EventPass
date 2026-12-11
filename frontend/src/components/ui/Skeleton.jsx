export function SkeletonRow() {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-zinc-100 px-5 py-4 last:border-b-0 dark:border-zinc-800/80">
      <div className="space-y-2">
        <div className="h-4 w-48 animate-pulse rounded bg-zinc-200/80 dark:bg-zinc-800" />
        <div className="h-3 w-72 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800/60" />
      </div>
      <div className="flex items-center gap-4">
        <div className="h-4 w-16 animate-pulse rounded bg-zinc-200/80 dark:bg-zinc-800" />
        <div className="h-8 w-20 animate-pulse rounded-lg bg-zinc-200/80 dark:bg-zinc-800" />
      </div>
    </div>
  );
}
