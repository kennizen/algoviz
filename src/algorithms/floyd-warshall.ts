import type { CodeLine } from "@/engine/types";
import { edgeList, placeNodes, type GraphAlgorithm, type GraphFrame, type GraphInput, type WeightedEdge } from "./graph-frame";
import type { Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** Each table has one row and column per node, so a small graph keeps every number readable. */
const MAX_NODES = 6;

/** As Wikipedia gives it: start from the edges alone, then let paths go through one more node at a time. */
const iterative: CodeLine[] = [
  { text: "function floydWarshall(nodeCount, edges) {" },
  { id: "makeDistance", text: "  const distance = [];" },
  { id: "row", text: "  for (let i = 0; i < nodeCount; i++) {" },
  { id: "makeRow", text: "    distance[i] = [];" },
  { id: "column", text: "    for (let j = 0; j < nodeCount; j++) {" },
  { id: "clearOne", text: "      distance[i][j] = Infinity;" },
  { text: "    }" },
  { id: "selfZero", text: "    distance[i][i] = 0;" },
  { text: "  }" },
  { id: "eachEdge", text: "  for (let i = 0; i < edges.length; i++) {" },
  { id: "takeEdge", text: "    const edge = edges[i];" },
  { id: "setEdge", text: "    distance[edge.from][edge.to] = edge.weight;" },
  { text: "  }" },
  { text: "  // Let paths go through node k, one k at a time." },
  { id: "via", text: "  for (let k = 0; k < nodeCount; k++) {" },
  { id: "from", text: "    for (let i = 0; i < nodeCount; i++) {" },
  { id: "to", text: "      for (let j = 0; j < nodeCount; j++) {" },
  { id: "tryPath", text: "        const through = distance[i][k] + distance[k][j];" },
  { id: "better", text: "        if (through < distance[i][j]) {" },
  { id: "update", text: "          distance[i][j] = through;" },
  { text: "        }" },
  { text: "      }" },
  { text: "    }" },
  { text: "  }" },
  { id: "done", text: "  return distance;" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope or not set yet. */
interface Locals {
  nodeCount: number;
  edges: WeightedEdge[];
  i?: number;
  j?: number;
  k?: number;
  edge?: WeightedEdge;
  through?: number;
  [name: string]: unknown;
}

interface Context {
  input: GraphInput;
  /**
   * The table as the listing has filled it in so far. NaN is a cell not made yet.
   * Its rows are built here line by line: the tracer copies lists one level deep, so its own rows change under it.
   */
  matrix: number[][];
  through: number | null;
  target: [number, number] | null;
  parts: [number, number][];
  changed: [number, number] | null;
  /** The two nodes of the cell being tried. */
  from: number | null;
  to: number | null;
  updates: number;
}

const far = (distance: number) => (distance === Infinity ? "infinity" : String(distance));
const sum = (a: number, b: number) => (a === Infinity || b === Infinity ? "infinity" : String(a + b));

function explain({ id, before }: Stopped<Locals>, context: Context): string {
  const { nodeCount, edges, i = 0, j = 0, k = 0, through = 0 } = before;
  const edge = before.edge;
  const table = context.matrix;
  context.changed = null;

  switch (id) {
    case "makeDistance":
      return "distance[i][j] will hold the shortest distance found so far from i to j.";
    case "row":
      context.from = i < nodeCount ? i : null;
      return i < nodeCount ? `Fill in row ${i}, the distances from ${i}.` : "Every row is filled in.";
    case "makeRow":
      return `Make row ${i}.`;
    case "column":
      return j < nodeCount ? (j === 0 ? "Start every distance at infinity." : `Next, column ${j}.`) : `Row ${i} is all infinity so far.`;
    case "clearOne":
      table[i][j] = Infinity;
      return `No path from ${i} to ${j} is known yet.`;
    case "selfZero":
      table[i][i] = 0;
      return `${i} is 0 away from itself.`;
    case "eachEdge":
      context.from = null;
      return i < edges.length ? (i === 0 ? "Now write in each edge." : "Next edge.") : "Every edge is written in. These are the paths that use no other node.";
    case "takeEdge":
      context.from = edges[i].from;
      context.to = edges[i].to;
      return `Take the edge from ${edges[i].from} to ${edges[i].to}.`;
    case "setEdge":
      table[edge!.from][edge!.to] = edge!.weight;
      context.changed = [edge!.from, edge!.to];
      context.from = null;
      context.to = null;
      return `Going straight there, ${edge!.from} to ${edge!.to} is ${edge!.weight}.`;
    case "via":
      context.target = null;
      context.parts = [];
      if (k < nodeCount) {
        context.through = k;
        return k === 0
          ? "Now let paths go through node 0 as a stop on the way. Check every pair of nodes."
          : `Paths may now stop at any node up to ${k}. Check every pair again, going through ${k}.`;
      }
      context.through = null;
      return "Every node has had its turn, so each distance is now the shortest.";
    case "from":
      context.target = null;
      context.parts = [];
      context.from = i < nodeCount ? i : null;
      context.to = null;
      return i < nodeCount ? `Paths from ${i}.` : `Every pair has been checked through ${k}.`;
    case "to":
      if (j < nodeCount) {
        context.to = j;
        context.target = [i, j];
        context.parts = [[i, k], [k, j]];
        return `From ${i} to ${j}, through ${k}?`;
      }
      context.target = null;
      context.parts = [];
      context.to = null;
      return `Every path from ${i} has been checked through ${k}.`;
    case "tryPath":
      return `${i} to ${k} is ${far(table[i][k])}, and ${k} to ${j} is ${far(table[k][j])}. Together that is ${sum(table[i][k], table[k][j])}.`;
    case "better":
      if (through === Infinity) return `Infinity is no shorter than ${far(table[i][j])}.`;
      return through < table[i][j]
        ? `${through} is shorter than ${far(table[i][j])}, the best from ${i} to ${j} so far.`
        : `${through} is not shorter than ${far(table[i][j])}, so keep it.`;
    case "update":
      table[i][j] = through;
      context.changed = [i, j];
      context.updates++;
      return `The shortest path from ${i} to ${j} is now ${through}, going through ${k}.`;
    case "done": {
      context.target = null;
      context.parts = [];
      context.from = null;
      context.to = null;
      const below = table.findIndex((row, n) => row[n] < 0);
      return below >= 0
        ? `Return the table. ${below} is less than 0 away from itself, so a loop through it adds up to less than 0, and paths that touch that loop have no shortest length.`
        : "Return the table. Row i, column j is the shortest distance from i to j.";
    }

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(_after: Locals, context: Context): GraphFrame {
  const { input } = context;
  const tone = (node: number): Tone => {
    if (node === context.through) return "current";
    if (node === context.from || node === context.to) return "compare";
    return "idle";
  };
  return {
    nodes: placeNodes(input.nodeCount, tone),
    edges: edgeList(input).map(({ from, to, weight }) => ({
      from,
      to,
      label: String(weight),
      // Lit while the edge is being written into the table.
      tone: context.through === null && context.from === from && context.to === to ? "checking" : "idle",
    })),
    directed: true,
    order: [],
    strips: [],
    matrix: {
      values: context.matrix.map((row) => [...row]),
      through: context.through,
      target: context.target,
      parts: context.parts,
      changed: context.changed,
    },
    count: { value: context.updates, label: "shorter paths found" },
  };
}

const explainer = {
  watch: ["nodeCount", "edges", "i", "j", "k", "edge", "through"],
  start: (input: GraphInput): Context => ({
    input,
    matrix: Array.from({ length: input.nodeCount }, () => Array.from({ length: input.nodeCount }, () => NaN)),
    through: null,
    target: null,
    parts: [],
    changed: null,
    from: null,
    to: null,
    updates: 0,
  }),
  args: (input: GraphInput) => [input.nodeCount, edgeList(input)],
  finish: (_returned: unknown, input: GraphInput): Locals => ({ nodeCount: input.nodeCount, edges: edgeList(input) }),
  explain,
  draw,
};

export const floydWarshall: GraphAlgorithm = {
  slug: "floyd-warshall",
  name: "Floyd-Warshall shortest paths",
  summary:
    "Find the shortest distance between every pair of nodes at once. Start with the edges alone, then let paths stop at node 0, then at node 1 as well, and so on.",
  time: { best: "O(V³)", worst: "O(V³)" },
  fact: { label: "Finds", value: "Every pair" },
  weighted: true,
  directed: true,
  negativeWeights: true,
  usesStart: false,
  maxNodes: MAX_NODES,
  // A loop through 0, 1, 3 and 4, and one negative edge, so most pairs find a shorter way round.
  sample: {
    nodeCount: 5,
    edges: [[0, 1], [0, 2], [1, 3], [1, 4], [3, 4], [4, 2], [4, 0], [2, 1]],
    weights: [3, 8, 1, 7, 2, 1, 2, -2],
    start: 0,
  },
  legend: [
    { tone: "current", label: "Stop on the way (k)" },
    { tone: "compare", label: "From and to (i, j)" },
    { tone: "found", label: "Just changed" },
  ],
  variants: [{ id: "iterative", label: "Iterative", space: "O(V²)", code: iterative, run: traced(iterative, explainer) }],
};
