import type { CodeLine } from "@/engine/types";
import { distanceNote, edgeList, placeNodes, type GraphAlgorithm, type GraphFrame, type GraphInput, type WeightedEdge } from "./graph-frame";
import type { Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** As Wikipedia gives it, with the usual early stop: a round that changes nothing means every distance is final. */
const iterative: CodeLine[] = [
  { text: "function bellmanFord(nodeCount, edges, start) {" },
  { id: "makeDistance", text: "  const distance = [];" },
  { id: "clear", text: "  for (let node = 0; node < nodeCount; node++) {" },
  { id: "clearOne", text: "    distance[node] = Infinity;" },
  { text: "  }" },
  { id: "startZero", text: "  distance[start] = 0;" },
  { text: "  // A shortest path has at most nodeCount - 1 edges." },
  { id: "round", text: "  for (let round = 1; round < nodeCount; round++) {" },
  { id: "startChanged", text: "    let changed = false;" },
  { id: "relax", text: "    for (let i = 0; i < edges.length; i++) {" },
  { id: "takeEdge", text: "      const edge = edges[i];" },
  { id: "tryPath", text: "      const through = distance[edge.from] + edge.weight;" },
  { id: "better", text: "      if (through < distance[edge.to]) {" },
  { id: "update", text: "        distance[edge.to] = through;" },
  { id: "markChanged", text: "        changed = true;" },
  { text: "      }" },
  { text: "    }" },
  { id: "settled", text: "    if (!changed) break;" },
  { text: "  }" },
  { text: "  // If an edge still helps, a loop is below 0." },
  { id: "check", text: "  for (let i = 0; i < edges.length; i++) {" },
  { id: "checkEdge", text: "    const edge = edges[i];" },
  { id: "checkPath", text: "    const through = distance[edge.from] + edge.weight;" },
  { id: "loopFound", text: "    if (through < distance[edge.to]) return null;" },
  { text: "  }" },
  { id: "done", text: "  return distance;" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope or not set yet. */
interface Locals {
  nodeCount: number;
  edges: WeightedEdge[];
  start: number;
  distance?: number[] | null;
  node?: number;
  round?: number;
  changed?: boolean;
  i?: number;
  edge?: WeightedEdge;
  through?: number;
  [name: string]: unknown;
}

interface Context {
  input: GraphInput;
  distance: number[];
  /** The edge, by its index, that gave each node its best distance so far. Together they make the shortest paths. */
  via: Map<number, number>;
  /** The edge being tried, by its index. */
  trying: number | null;
  tried: number;
  /** Set when an edge can still shorten a path after every round, which only a loop below 0 allows. */
  negativeLoop: boolean;
  finished: boolean;
}

const far = (distance: number) => (distance === Infinity ? "infinity" : String(distance));
const plus = (weight: number) => (weight < 0 ? `- ${-weight}` : `+ ${weight}`);

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { nodeCount, edges, start, node = 0, round = 1, changed = false, i = 0, through = 0 } = before;
  const distance = before.distance ?? [];
  const edge = before.edge;
  if (after.distance) context.distance = after.distance;

  switch (id) {
    case "makeDistance":
      return "distance will hold the shortest distance found so far from the start to each node.";
    case "clear":
      return node < nodeCount ? `Go to node ${node}.` : "No node has been reached yet.";
    case "clearOne":
      return `Node ${node} has not been reached, so its distance is infinity.`;
    case "startZero":
      return `The start, ${start}, is 0 away from itself.`;
    case "round":
      context.trying = null;
      return round < nodeCount
        ? `Round ${round} of at most ${nodeCount - 1}: try every edge once.`
        : `That was round ${nodeCount - 1}, the last one a shortest path could need.`;
    case "startChanged":
      return "Nothing has changed in this round yet.";
    case "relax":
      if (i < edges.length) {
        context.trying = i;
        return i === 0 ? "Go through the edges in order." : "Next edge.";
      }
      context.trying = null;
      return `Every edge has been tried in round ${round}.`;
    case "takeEdge":
      context.tried++;
      return `Take the edge from ${edges[i].from} to ${edges[i].to}, of length ${edges[i].weight}.`;
    case "tryPath":
      if (distance[edge!.from] === Infinity) return `${edge!.from} has not been reached yet, so this edge leads nowhere new.`;
      return `Through ${edge!.from}, ${edge!.to} is ${distance[edge!.from]} ${plus(edge!.weight)} = ${distance[edge!.from] + edge!.weight} away.`;
    case "better":
      if (through === Infinity) return `Infinity is not shorter than ${far(distance[edge!.to])}.`;
      return through < distance[edge!.to]
        ? `${through} is shorter than ${far(distance[edge!.to])}, the best so far.`
        : `${through} is not shorter than ${far(distance[edge!.to])}, so keep the old distance.`;
    case "update":
      context.via.set(edge!.to, i);
      return `${edge!.to}'s distance is now ${through}.`;
    case "markChanged":
      return "Note that something changed in this round.";
    case "settled":
      context.trying = null;
      return changed
        ? "Something changed, so another round may find shorter paths still."
        : `Nothing changed in round ${round}, so no later round could change anything either. Stop early.`;
    case "check":
      if (i < edges.length) {
        context.trying = i;
        return i === 0 ? "Check every edge once more. If any still gives a shorter path, a loop adds up to less than 0." : "Check the next edge.";
      }
      context.trying = null;
      return "No edge can shorten any path, so there is no loop below 0.";
    case "checkEdge":
      return `Take the edge from ${edges[i].from} to ${edges[i].to}, of length ${edges[i].weight}.`;
    case "checkPath":
      if (distance[edge!.from] === Infinity) return `${edge!.from} was never reached, so this edge cannot help.`;
      return `Through ${edge!.from}, ${edge!.to} would be ${distance[edge!.from]} ${plus(edge!.weight)} = ${distance[edge!.from] + edge!.weight}.`;
    case "loopFound":
      if (through < distance[edge!.to]) {
        context.negativeLoop = true;
        return `${through} is still shorter than ${distance[edge!.to]}. Every extra trip round a loop makes it shorter, so there is no shortest path. Return null.`;
      }
      return `${through} is not shorter than ${far(distance[edge!.to])}.`;
    case "done":
      context.finished = true;
      return `Return the distances: ${distance.map((d, n) => `${n} is ${far(d)}`).join(", ")}.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(_after: Locals, context: Context): GraphFrame {
  const { input, distance } = context;
  const edges = edgeList(input);
  const trying = context.trying === null ? null : edges[context.trying];
  const reached = (node: number) => distance[node] !== undefined && distance[node] !== Infinity;
  const tone = (node: number): Tone => {
    if (trying && node === trying.from) return "current";
    if (trying && node === trying.to) return "compare";
    if (context.finished && reached(node)) return "visited";
    if (reached(node)) return "waiting";
    return "idle";
  };
  const best = new Set(context.via.values());
  return {
    nodes: placeNodes(input.nodeCount, tone, (node) => distanceNote(distance[node])),
    edges: edges.map(({ from, to, weight }, n) => ({
      from,
      to,
      label: String(weight),
      tone: n === context.trying ? "checking" : context.negativeLoop ? "idle" : best.has(n) ? "tree" : "idle",
    })),
    directed: true,
    order: [],
    strips: [],
    count: { value: context.tried, label: "edges tried" },
  };
}

const explainer = {
  watch: ["nodeCount", "edges", "start", "distance", "node", "round", "changed", "i", "edge", "through"],
  start: (input: GraphInput): Context => ({
    input,
    distance: [],
    via: new Map(),
    trying: null,
    tried: 0,
    negativeLoop: false,
    finished: false,
  }),
  args: (input: GraphInput) => [input.nodeCount, edgeList(input), input.start],
  finish: (returned: unknown, input: GraphInput): Locals => ({
    nodeCount: input.nodeCount,
    edges: edgeList(input),
    start: input.start,
    distance: returned as number[] | null,
  }),
  explain,
  draw,
};

export const bellmanFord: GraphAlgorithm = {
  slug: "bellman-ford",
  name: "Bellman-Ford shortest path",
  summary:
    "Find the shortest distance from the start to every node, even when some edges are negative. Try every edge, round after round, until nothing gets shorter.",
  time: { best: "O(E)", worst: "O(V · E)" },
  fact: { label: "Allows", value: "Negative weights" },
  weighted: true,
  directed: true,
  negativeWeights: true,
  // Two negative edges make the long way round shorter: 1 is 5 away through 2, and 5 is 3 away through 6.
  sample: {
    nodeCount: 8,
    edges: [[0, 1], [0, 2], [2, 1], [1, 3], [1, 4], [2, 5], [2, 6], [6, 5], [4, 7], [3, 7]],
    weights: [6, 2, 3, 2, -2, 5, 4, -3, 4, -1],
    start: 0,
  },
  legend: [
    { tone: "current", label: "Edge starts here" },
    { tone: "compare", label: "Edge ends here" },
    { tone: "waiting", label: "Reached" },
    { tone: "visited", label: "Final" },
  ],
  variants: [{ id: "iterative", label: "Iterative", space: "O(V)", code: iterative, run: traced(iterative, explainer) }],
};
