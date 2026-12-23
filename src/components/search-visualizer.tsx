import type { SearchAlgorithm, SearchInput as Input } from "@/algorithms/sort-frame";
import { InfoHint } from "./info-hint";
import { SearchInput } from "./search-input";
import { SortStage } from "./sort-stage";
import { Visualizer } from "./visualizer";

/** 82 sits near the end, so the first search shows most of the walk. In sorted order it takes binary search four looks. */
const DEFAULT_INPUT: Input = { list: [38, 27, 43, 12, 9, 82, 20, 61], target: 82 };
const SORTED_INPUT: Input = { ...DEFAULT_INPUT, list: [9, 12, 20, 27, 38, 43, 61, 82] };

export function SearchVisualizer({ search }: { search: SearchAlgorithm }) {
  const initial = search.needsSorted ? SORTED_INPUT : DEFAULT_INPUT;
  return (
    <Visualizer
      algorithm={search}
      initial={initial}
      stage={(frame, duration) => <SortStage frame={frame} usesResultRow={search.usesResultRow} duration={duration} />}
      count={(frame) => ({ value: frame.comparisons, label: "compared" })}
      facts={
        <div>
          <dt className="flex items-center gap-1 text-muted">
            Needs sorting
            <InfoHint label="Why some searches need a sorted list" align="end">
              {search.needsSorted
                ? `${search.name} only works on a sorted list. It uses the order to skip values it never has to check.`
                : `${search.name} checks values one by one, so the list can be in any order.`}
            </InfoHint>
          </dt>
          <dd>{search.needsSorted ? "Yes" : "No"}</dd>
        </div>
      }
      input={(run) => <SearchInput initial={initial} sortFirst={search.needsSorted} onSubmit={run} />}
    />
  );
}

/** The page for one search algorithm. The app downloads this file with the first page of its kind. */
export default function Page({ algorithm }: { algorithm: SearchAlgorithm }) {
  // The key gives each one its own player, so nothing carries over.
  return <SearchVisualizer key={algorithm.slug} search={algorithm} />;
}
