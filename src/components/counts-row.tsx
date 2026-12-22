import type { SortFrame } from "@/algorithms/sort-frame";

/** Counting sort's count list: one cell per value, its index above and its count inside. Plain CSS, no animation library. */
export function CountsRow({ counts }: { counts: NonNullable<SortFrame["counts"]> }) {
  return (
    <div className="shrink-0 px-2 pb-3">
      <p className="mb-1 text-xs text-muted">
        <span className="font-medium text-ink">count</span>, {counts.label ?? "one place for each value"}
      </p>
      <ol aria-label="count" className="grid auto-cols-fr grid-flow-col gap-1">
        {counts.values.map((count, index) => {
          const tone = index === counts.active ? "bg-(--tone-current) text-white" : index === counts.previous ? "bg-(--tone-compare) text-white" : "bg-panel";
          return (
            <li key={index} className="min-w-0 text-center">
              <span className="block font-mono text-[10px] leading-4 text-muted">{index}</span>
              <span className={`block rounded-md py-1 font-mono text-xs tabular-nums transition-colors duration-300 ${tone}`}>{count}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
