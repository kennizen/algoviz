import type { TreeAlgorithm, TreeInput as Input } from "@/algorithms/tree";
import { trees } from "@/algorithms/tree-list";
import { GraphStage } from "./graph-stage";
import { TreeInput } from "./tree-input";
import { Visualizer } from "./visualizer";

/** Four full levels but one, so every traversal order is easy to tell apart. Inorder gives them sorted. */
const DEFAULT_INPUT: Input = { values: [50, 30, 70, 20, 40, 60, 80, 35, 65] };

/** The same tree, and a value that goes left, right, then right again to a new place under 40. */
const INSERT_INPUT: Input = { ...DEFAULT_INPUT, insert: 45 };

export function TreeVisualizer({ tree }: { tree: TreeAlgorithm }) {
  const initial = tree.inserts ? INSERT_INPUT : DEFAULT_INPUT;
  return (
    <Visualizer
      algorithm={tree}
      initial={initial}
      stage={(frame, duration) => <GraphStage frame={frame} duration={duration} />}
      count={(frame) => frame.count ?? { value: frame.order.length, label: "visited" }}
      facts={
        <div>
          <dt className="text-muted">{tree.fact.label}</dt>
          <dd>{tree.fact.value}</dd>
        </div>
      }
      input={(run) => <TreeInput initial={initial} inserts={tree.inserts ?? false} onSubmit={run} />}
    />
  );
}

/** The page for one tree algorithm, found by its slug. The app loads this file only when a tree page opens. */
export default function TreePage({ slug }: { slug: string }) {
  const tree = trees.find((each) => each.slug === slug);
  if (!tree) return null;
  // The key gives each algorithm its own player, so nothing carries over.
  return <TreeVisualizer key={slug} tree={tree} />;
}
