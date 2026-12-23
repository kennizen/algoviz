import type { SortAlgorithm } from "@/algorithms/sort-frame";
import { sorts } from "@/algorithms/sort-list";
import { InfoHint } from "./info-hint";
import { CountsRow } from "./counts-row";
import { NumberInput } from "./number-input";
import { SortStage } from "./sort-stage";
import { Visualizer } from "./visualizer";

const DEFAULT_INPUT = [38, 27, 43, 12, 9, 82, 20, 61];

export function SortVisualizer({ sort }: { sort: SortAlgorithm }) {
  const sample = sort.sample ?? DEFAULT_INPUT;
  return (
    <Visualizer
      algorithm={sort}
      initial={sample}
      stage={(frame, duration) => (
        <div className="flex h-full flex-col">
          <div className="min-h-0 flex-1">
            <SortStage frame={frame} usesResultRow={sort.usesResultRow} duration={duration} />
          </div>
          {frame.counts && <CountsRow counts={frame.counts} />}
        </div>
      )}
      count={(frame) => ({ value: frame.comparisons, label: "compared" })}
      facts={
        <div>
          <dt className="flex items-center gap-1 text-muted">
            Stable
            <InfoHint label="What stable means" align="end">
              A stable sort keeps equal values in their original order. If two cards both show 5, the one that came first
              stays first.{" "}
              {sort.stable
                ? `${sort.name} is stable, so equal values never change places.`
                : `${sort.name} is not stable. A swap can move a value past an equal one, so equal values may change places.`}
            </InfoHint>
          </dt>
          <dd>{sort.stable ? "Yes" : "No"}</dd>
        </div>
      }
      input={(run) => <NumberInput initial={sample} maxValue={sort.maxValue} onSubmit={run} />}
    />
  );
}

/** The page for one sort algorithm, found by its slug. The app loads this file only when a sort page opens. */
export default function SortPage({ slug }: { slug: string }) {
  const sort = sorts.find((each) => each.slug === slug);
  if (!sort) return null;
  // The key gives each algorithm its own player, so nothing carries over.
  return <SortVisualizer key={slug} sort={sort} />;
}
