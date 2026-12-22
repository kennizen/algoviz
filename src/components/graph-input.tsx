import { useState, type FormEvent } from "react";
import { MAX_NODES, NEARBY, type GraphAlgorithm, type GraphInput as Input } from "@/algorithms/graph-frame";
import { findCycle, MAX_WEIGHT, parseEdges, parseStart } from "@/engine/parse-graph";
import { InfoHint } from "./info-hint";
import { Tooltip } from "./tooltip";

/** Random picks between this many and the most nodes allowed. */
const MIN_RANDOM_NODES = 6;
/** How many edges Random adds beyond the ones that join every node, so the graph has some loops. */
const EXTRA_EDGES = 3;
/** The most negative weight Random picks, so negative edges stay a surprise rather than the rule. */
const MOST_NEGATIVE = -3;

const button = "h-11 rounded-xl border border-line bg-surface px-4 text-sm font-medium transition-colors hover:border-muted";
const field = "h-11 w-full rounded-xl border border-line bg-surface px-3 font-mono text-base aria-invalid:border-danger sm:text-sm";

type Options = Pick<GraphAlgorithm, "weighted" | "directed" | "negativeWeights" | "usesStart" | "acyclic" | "maxNodes">;

const textOf = ({ edges, weights }: Input, directed: boolean) =>
  edges.map(([a, b], n) => `${a}${directed ? ">" : "-"}${b}${weights ? `:${weights[n]}` : ""}`).join(", ");

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

/** True when some loop of edges adds up to less than 0, so shortest paths would have no end. */
function hasNegativeCycle({ nodeCount, edges, weights = [] }: Input) {
  const distance = new Array<number>(nodeCount).fill(0);
  for (let round = 0; round < nodeCount; round++) {
    edges.forEach(([a, b], n) => {
      distance[b] = Math.min(distance[b], distance[a] + weights[n]);
    });
  }
  return edges.some(([a, b], n) => distance[a] + weights[n] < distance[b]);
}

/** A random graph where every node can be reached, using only short edges between nearby nodes. */
function randomInput(options: Options): Input {
  const most = options.maxNodes ?? MAX_NODES;
  const least = Math.min(MIN_RANDOM_NODES, most - 2);
  const nodeCount = least + Math.floor(Math.random() * (most - least + 1));
  const usable = NEARBY.filter(([a, b]) => a < nodeCount && b < nodeCount);
  const reached = new Set([0]);
  let edges: [number, number][] = [];
  // Grow a tree from node 0, one random edge at a time, until it reaches every node.
  while (reached.size < nodeCount) {
    const [a, b] = pick(usable.filter(([x, y]) => reached.has(x) !== reached.has(y)));
    edges.push([a, b]);
    reached.add(a);
    reached.add(b);
  }
  const spare = usable.filter(([a, b]) => !edges.some(([x, y]) => x === a && y === b));
  for (let n = 0; n < EXTRA_EDGES && spare.length > 0; n++) edges.push(spare.splice(Math.floor(Math.random() * spare.length), 1)[0]);
  edges.sort((x, y) => x[0] - y[0] || x[1] - y[1]);

  // Point every edge from earlier to later in a random order of the nodes, so there are no loops.
  // The first node in that order can reach every other one, so it is the start.
  let start = Math.floor(Math.random() * nodeCount);
  if (options.directed) {
    const rank = Array.from({ length: nodeCount }, () => Math.random());
    edges = edges.map(([a, b]) => (rank[a] < rank[b] ? [a, b] : [b, a]));
    start = rank.indexOf(Math.min(...rank));
    // Turning one edge round makes a loop, which shortest paths can handle and a topological order cannot.
    if (!options.acyclic) {
      const n = Math.floor(Math.random() * edges.length);
      edges[n] = [edges[n][1], edges[n][0]];
    }
  }

  const weight = () =>
    options.negativeWeights && Math.random() < 0.25
      ? MOST_NEGATIVE + Math.floor(Math.random() * -MOST_NEGATIVE)
      : 1 + Math.floor(Math.random() * MAX_WEIGHT);
  const weights = options.weighted ? edges.map(weight) : undefined;
  const input = { nodeCount, edges, weights, start };
  // A loop that adds up to less than 0 has no shortest path. Typed graphs may have one, random ones never do.
  if (options.negativeWeights && hasNegativeCycle(input)) return randomInput(options);
  return input;
}

/** What the info box says about writing edges, for this kind of graph. */
function howToWrite({ weighted, directed, negativeWeights, usesStart = true, acyclic }: Options, maxNodes: number) {
  const join = directed ? "an arrow" : "a dash";
  const edge = directed ? (weighted ? "0>1:4, 0>2:1" : "0>1, 0>2, 1>3") : weighted ? "0-1:4, 0-2:1" : "0-1, 0-2, 1-3";
  const lengths = weighted ? `, then a colon and its length from ${negativeWeights ? -MAX_WEIGHT : 1} to ${MAX_WEIGHT}` : "";
  const way = directed ? "Each edge goes one way, from the first node to the second." : "Every edge goes both ways.";
  const loops = acyclic ? " The edges must not form a loop." : "";
  const start = usesStart ? " Start is the node the algorithm begins at." : "";
  return `Write each edge as two nodes joined by ${join}${lengths}, like ${edge}. Nodes are numbered 0 to ${maxNodes - 1}. ${way}${loops}${start}`;
}

interface Props {
  initial: Input;
  options: Options;
  onSubmit: (input: Input) => void;
}

export function GraphInput({ initial, options, onSubmit }: Props) {
  const { weighted = false, directed = false, negativeWeights = false, usesStart = true } = options;
  const maxNodes = options.maxNodes ?? MAX_NODES;
  const [edgesText, setEdgesText] = useState(textOf(initial, directed));
  const [startText, setStartText] = useState(String(initial.start));
  const [error, setError] = useState<{ field: "edges" | "start"; message: string } | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const edges = parseEdges(edgesText, maxNodes, { weighted, directed, negative: negativeWeights });
    if (!edges.ok) return setError({ field: "edges", message: edges.error });
    if (options.acyclic) {
      const cycle = findCycle(edges.nodeCount, edges.edges);
      if (cycle) return setError({ field: "edges", message: `These edges make a loop, ${cycle.join(" > ")}, so no order can put every node before the ones it points to. Remove one of them.` });
    }
    const start = usesStart ? parseStart(startText, edges.nodeCount) : ({ ok: true, value: 0 } as const);
    if (!start.ok) return setError({ field: "start", message: start.error });
    setError(null);
    onSubmit({ nodeCount: edges.nodeCount, edges: edges.edges, weights: weighted ? edges.weights : undefined, start: start.value });
  };

  const shuffle = () => {
    const next = randomInput(options);
    setEdgesText(textOf(next, directed));
    setStartText(String(next.start));
    setError(null);
    onSubmit(next);
  };

  const describedBy = (name: "edges" | "start") => (error?.field === name ? "edges-hint graph-error" : "edges-hint");
  const least = Math.min(MIN_RANDOM_NODES, maxNodes - 2);

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-[1_1_16rem]">
          <div className="relative mb-1.5 flex items-center gap-1">
            <label htmlFor="edges" className="text-sm font-medium">
              Edges
            </label>
            <InfoHint label="How to enter a graph" id="edges-hint" anchor="parent" side="top">
              {howToWrite(options, maxNodes)}
            </InfoHint>
          </div>
          <input
            id="edges"
            value={edgesText}
            onChange={(e) => setEdgesText(e.target.value)}
            aria-invalid={error?.field === "edges"}
            aria-describedby={describedBy("edges")}
            autoComplete="off"
            className={field}
          />
        </div>
        {usesStart && (
          <div className="w-24">
            <label htmlFor="start" className="mb-1.5 block text-sm font-medium">
              Start
            </label>
            <input
              id="start"
              inputMode="numeric"
              value={startText}
              onChange={(e) => setStartText(e.target.value)}
              aria-invalid={error?.field === "start"}
              aria-describedby={describedBy("start")}
              autoComplete="off"
              className={field}
            />
          </div>
        )}
        <Tooltip label="Run on the graph you typed" align="start">
          <button type="submit" className={button}>Run</button>
        </Tooltip>
        <Tooltip label={`Run on a random graph of ${least} to ${maxNodes} nodes`} align="end">
          <button type="button" className={button} onClick={shuffle}>Random</button>
        </Tooltip>
      </div>
      {error && <p id="graph-error" role="alert" className="mt-2 text-sm text-danger">{error.message}</p>}
    </form>
  );
}
