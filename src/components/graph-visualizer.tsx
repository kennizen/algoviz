import type { GraphAlgorithm, GraphInput as Input } from "@/algorithms/graph-frame";
import { graphs } from "@/algorithms/graph-list";
import { GraphInput } from "./graph-input";
import { GraphStage } from "./graph-stage";
import { Visualizer } from "./visualizer";

/**
 * Two rings around node 0, joined by a few cross edges, so breadth-first and depth-first visit in clearly different orders.
 * Breadth-first: 0, 1, 2, 3, 4, 5, 6, 7. Depth-first: 0, 1, 3, 7, 4, 5, 2, 6.
 */
const DEFAULT_INPUT: Input = {
  nodeCount: 8,
  edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [3, 7], [4, 5], [4, 7]],
  start: 0,
};

/** The same graph with lengths, chosen so the shortest route to 5 goes round through 2, not through 4. */
const WEIGHTED_INPUT: Input = { ...DEFAULT_INPUT, weights: [4, 1, 1, 2, 5, 8, 3, 1, 6] };

export function GraphVisualizer({ graph }: { graph: GraphAlgorithm }) {
  const initial = graph.sample ?? (graph.weighted ? WEIGHTED_INPUT : DEFAULT_INPUT);
  return (
    <Visualizer
      algorithm={graph}
      initial={initial}
      stage={(frame, duration) => <GraphStage frame={frame} duration={duration} />}
      count={(frame) => frame.count ?? { value: frame.order.length, label: "visited" }}
      facts={
        <div>
          <dt className="text-muted">{graph.fact.label}</dt>
          <dd>{graph.fact.value}</dd>
        </div>
      }
      input={(run) => <GraphInput initial={initial} options={graph} onSubmit={run} />}
    />
  );
}

/** The page for one graph algorithm, found by its slug. The app loads this file only when a graph page opens. */
export default function GraphPage({ slug }: { slug: string }) {
  const graph = graphs.find((each) => each.slug === slug);
  if (!graph) return null;
  // The key gives each algorithm its own player, so nothing carries over.
  return <GraphVisualizer key={slug} graph={graph} />;
}
