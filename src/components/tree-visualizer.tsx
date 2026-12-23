import type { TreeAlgorithm, TreeInput as Input } from "@/algorithms/tree";
import { GraphStage } from "./graph-stage";
import { TreeInput } from "./tree-input";
import { Visualizer } from "./visualizer";

/** Four full levels but one, so every traversal order is easy to tell apart. Inorder gives them sorted. */
const DEFAULT_INPUT: Input = { values: [50, 30, 70, 20, 40, 60, 80, 35, 65] };

export function TreeVisualizer({ tree }: { tree: TreeAlgorithm }) {
  return (
    <Visualizer
      algorithm={tree}
      initial={DEFAULT_INPUT}
      stage={(frame, duration) => <GraphStage frame={frame} duration={duration} />}
      count={(frame) => frame.count ?? { value: frame.order.length, label: "visited" }}
      facts={
        <div>
          <dt className="text-muted">{tree.fact.label}</dt>
          <dd>{tree.fact.value}</dd>
        </div>
      }
      input={(run) => <TreeInput initial={DEFAULT_INPUT} onSubmit={run} />}
    />
  );
}

/** The page for one tree algorithm. The app downloads this file with the first page of its kind. */
export default function Page({ algorithm }: { algorithm: TreeAlgorithm }) {
  // The key gives each one its own player, so nothing carries over.
  return <TreeVisualizer key={algorithm.slug} tree={algorithm} />;
}
