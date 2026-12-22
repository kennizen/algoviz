import type { CodeLine } from "@/engine/types";
import { distanceNote, edgeKey, placeNodes, weightedAdjacency, type GraphAlgorithm, type GraphFrame, type GraphInput } from "./graph-frame";
import type { Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** Prim's with an array scan, like Dijkstra's: each round, the node with the cheapest edge into the tree joins it. */
const iterative: CodeLine[] = [
  { text: "function prim(graph, start) {" },
  { text: "  // cost[n] is the lightest edge from the tree to n." },
  { id: "makeCost", text: "  const cost = [];" },
  { id: "makeParent", text: "  const parent = [];" },
  { id: "makeInTree", text: "  const inTree = [];" },
  { id: "clear", text: "  for (let node = 0; node < graph.length; node++) {" },
  { id: "clearCost", text: "    cost[node] = Infinity;" },
  { id: "clearParent", text: "    parent[node] = -1;" },
  { id: "clearInTree", text: "    inTree[node] = false;" },
  { text: "  }" },
  { id: "startZero", text: "  cost[start] = 0;" },
  { id: "round", text: "  for (let round = 0; round < graph.length; round++) {" },
  { text: "    // Pick the cheapest node to join the tree." },
  { id: "startCheapest", text: "    let cheapest = -1;" },
  { id: "startLowest", text: "    let lowest = Infinity;" },
  { id: "scan", text: "    for (let node = 0; node < graph.length; node++) {" },
  { id: "check", text: "      if (!inTree[node] && cost[node] < lowest) {" },
  { id: "pick", text: "        cheapest = node;" },
  { id: "keepLowest", text: "        lowest = cost[node];" },
  { text: "      }" },
  { text: "    }" },
  { id: "unreachable", text: "    if (cheapest === -1) break;" },
  { id: "join", text: "    inTree[cheapest] = true;" },
  { text: "    // Its edges may be cheaper ways in for others." },
  { id: "relax", text: "    for (let i = 0; i < graph[cheapest].length; i++) {" },
  { id: "neighbour", text: "      const next = graph[cheapest][i].to;" },
  { id: "weight", text: "      const weight = graph[cheapest][i].weight;" },
  { id: "better", text: "      if (!inTree[next] && weight < cost[next]) {" },
  { id: "update", text: "        cost[next] = weight;" },
  { id: "setParent", text: "        parent[next] = cheapest;" },
  { text: "      }" },
  { text: "    }" },
  { text: "  }" },
  { id: "done", text: "  return parent;" },
  { text: "}" },
];

type Edge = { to: number; weight: number };

/** The listing's variables, as the tracer reads them. Any of them can be out of scope or not set yet. */
interface Locals {
  graph: Edge[][];
  start: number;
  cost?: number[];
  parent?: number[];
  inTree?: boolean[];
  node?: number;
  round?: number;
  cheapest?: number;
  lowest?: number;
  i?: number;
  next?: number;
  weight?: number;
  [name: string]: unknown;
}

interface Context {
  input: GraphInput;
  cost: number[];
  parent: number[];
  inTree: Set<number>;
  /** Nodes in the order they joined the tree. */
  order: number[];
  looking: number | null;
  candidate: number | null;
  current: number | null;
  trying: number | null;
  total: number;
}

const far = (cost: number) => (cost === Infinity ? "infinity" : String(cost));

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { graph, start, node = 0, round = 0, cheapest = -1, lowest = Infinity, i = 0, next = 0, weight = 0 } = before;
  const cost = before.cost ?? [];
  const inTree = before.inTree ?? [];
  if (after.cost) context.cost = after.cost;
  if (after.parent) context.parent = after.parent;

  switch (id) {
    case "makeCost":
      return "cost will hold, for each node, the lightest edge found so far that joins it to the tree.";
    case "makeParent":
      return "parent will hold which tree node that lightest edge comes from.";
    case "makeInTree":
      return "inTree marks the nodes already in the tree.";
    case "clear":
      return node < graph.length ? `Go to node ${node}.` : "No edge into the tree has been found yet.";
    case "clearCost":
      return `No edge joins ${node} to the tree yet, so its cost is infinity.`;
    case "clearParent":
      return `${node} has no parent yet.`;
    case "clearInTree":
      return `${node} is not in the tree.`;
    case "startZero":
      return `The tree grows from ${start}, so it costs nothing to add.`;

    case "round":
      context.current = null;
      context.trying = null;
      return round < graph.length ? `Round ${round + 1}: find the cheapest node not in the tree.` : "Every node has had its round.";
    case "startCheapest":
      context.candidate = null;
      return "No cheapest node yet.";
    case "startLowest":
      return "The lowest cost so far is infinity, so any reachable node beats it.";
    case "scan":
      if (node < graph.length) {
        context.looking = node;
        return `Look at node ${node}.`;
      }
      context.looking = null;
      return cheapest === -1 ? "Every node not in the tree is still out of reach." : `The cheapest node not in the tree is ${cheapest}, at ${lowest}.`;
    case "check":
      if (inTree[node]) return `${node} is in the tree already, so skip it.`;
      if (cost[node] === Infinity) return `No edge joins ${node} to the tree yet, so skip it.`;
      if (cost[node] < lowest) {
        return cheapest === -1
          ? `${node} costs ${cost[node]}, the first reachable node looked at.`
          : `${node} costs ${cost[node]}, less than ${lowest}.`;
      }
      return `${node} costs ${cost[node]}, not less than ${lowest}, so ${cheapest} stays the cheapest.`;
    case "pick":
      context.candidate = node;
      return `${node} is the cheapest so far.`;
    case "keepLowest":
      return `The lowest cost so far is ${cost[node]}.`;
    case "unreachable":
      if (cheapest === -1) {
        context.candidate = null;
        return "No other node can be reached from the tree. Stop.";
      }
      return `${cheapest} is the cheapest to join.`;
    case "join": {
      context.candidate = null;
      context.current = cheapest;
      context.inTree.add(cheapest);
      context.order.push(cheapest);
      const from = context.parent[cheapest];
      if (from === -1) return `Add ${cheapest} to the tree.`;
      context.total += cost[cheapest];
      return `Add ${cheapest} to the tree, joined to ${from} by its edge of weight ${cost[cheapest]}.`;
    }
    case "relax":
      if (i < graph[cheapest].length) {
        context.trying = graph[cheapest][i].to;
        return i === 0 ? `Look at each edge from ${cheapest}.` : `Next edge from ${cheapest}.`;
      }
      context.trying = null;
      return `Every edge from ${cheapest} has been looked at.`;
    case "neighbour":
      context.trying = graph[cheapest][i].to;
      return `It goes to ${graph[cheapest][i].to}.`;
    case "weight":
      return `It weighs ${graph[cheapest][i].weight}.`;
    case "better":
      if (inTree[next]) return `${next} is in the tree already.`;
      return weight < cost[next]
        ? `${weight} is lighter than ${far(cost[next])}, the cheapest way in for ${next} so far.`
        : `${weight} is not lighter than ${cost[next]}, so ${next} keeps its cheaper way in.`;
    case "update":
      return `${next}'s cost is now ${weight}.`;
    case "setParent":
      return `${next} would join through ${cheapest}.`;
    case "done":
      context.current = null;
      context.trying = null;
      return `Return the parents. Their edges make a tree of total weight ${context.total}.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(_after: Locals, context: Context): GraphFrame {
  const { input, cost, parent } = context;
  const reached = (node: number) => cost[node] !== undefined && cost[node] !== Infinity;
  const tone = (node: number): Tone => {
    if (node === context.current || node === context.candidate) return "current";
    if (node === context.trying || node === context.looking) return "compare";
    if (context.inTree.has(node)) return "visited";
    if (reached(node)) return "waiting";
    return "idle";
  };
  // An edge is in the tree once the node it leads to has joined.
  const tree = new Set([...context.inTree].filter((node) => parent[node] >= 0).map((node) => edgeKey(parent[node], node)));
  const tryingEdge = context.current !== null && context.trying !== null ? edgeKey(context.current, context.trying) : null;
  const waiting = Array.from({ length: input.nodeCount }, (_, n) => n)
    .filter((n) => reached(n) && !context.inTree.has(n))
    .sort((a, b) => cost[a] - cost[b]);
  return {
    nodes: placeNodes(input.nodeCount, tone, (node) => distanceNote(cost[node])),
    edges: input.edges.map(([from, to], n) => {
      const key = edgeKey(from, to);
      return { from, to, label: String(input.weights?.[n] ?? 1), tone: key === tryingEdge ? "checking" : tree.has(key) ? "tree" : "idle" };
    }),
    waiting: { label: "Reached", hint: "cheapest first", items: waiting, byPosition: false },
    order: [...context.order],
    orderLabel: "In the tree",
    count: { value: context.total, label: "total weight" },
  };
}

const explainer = {
  watch: ["graph", "start", "cost", "parent", "inTree", "node", "round", "cheapest", "lowest", "i", "next", "weight"],
  start: (input: GraphInput): Context => ({
    input,
    cost: [],
    parent: [],
    inTree: new Set(),
    order: [],
    looking: null,
    candidate: null,
    current: null,
    trying: null,
    total: 0,
  }),
  args: (input: GraphInput) => [weightedAdjacency(input), input.start],
  finish: (returned: unknown, input: GraphInput): Locals => ({ graph: weightedAdjacency(input), start: input.start, parent: returned as number[] }),
  explain,
  draw,
};

export const prim: GraphAlgorithm = {
  slug: "prim",
  name: "Prim's minimum spanning tree",
  summary:
    "Join every node using the lightest edges possible. Grow one tree from the start: each round, add the node with the lightest edge into the tree.",
  // Scanning every node each round, as here. A priority queue brings it down to O(E log V).
  time: { best: "O(V²)", worst: "O(V²)" },
  fact: { label: "Grows by", value: "Lightest edge in" },
  weighted: true,
  legend: [
    { tone: "current", label: "Cheapest, joining" },
    { tone: "compare", label: "Being looked at" },
    { tone: "waiting", label: "Reached" },
    { tone: "visited", label: "In the tree" },
  ],
  variants: [{ id: "iterative", label: "Iterative", space: "O(V)", code: iterative, run: traced(iterative, explainer) }],
};
