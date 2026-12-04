interface SkeletonRowsProps {
  rows?: number;
  columns?: number;
}

export function SkeletonRows({ rows = 6, columns = 5 }: SkeletonRowsProps) {
  return (
    <div className="divide-y divide-[#1E2636]" aria-busy="true" aria-label="Loading records">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div
          key={rIdx}
          className="grid gap-4 px-4 py-3 items-center"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((__, cIdx) => (
            <div
              key={cIdx}
              className="h-3.5 rounded bg-[#1B2230] opacity-75"
              style={{ width: cIdx === 0 ? '68%' : cIdx === columns - 1 ? '45%' : '82%' }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
