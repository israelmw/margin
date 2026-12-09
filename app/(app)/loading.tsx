export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading page">
      <div className="space-y-2">
        <div className="h-7 w-48 animate-pulse rounded bg-hover" />
        <div className="h-4 w-80 animate-pulse rounded bg-hover" />
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-[var(--radius-md)] border border-line bg-ink-2" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-[var(--radius-md)] border border-line bg-ink-2" />
    </div>
  );
}
