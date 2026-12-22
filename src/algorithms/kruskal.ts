import type { CodeLine } from "@/engine/types";
import { edgeKey, edgeList, placeNodes, type GraphAlgorithm, type GraphFrame, type GraphInput, type WeightedEdge } from "./graph-frame";
import type { Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** Kruskal's, with a plain union-find: each node points to a parent, and the node at the top names the group. */
function listing(find: CodeLine[]): CodeLine[] {
  return [
    { text: "function kruskal(nodeCount, edges) {" },
    { text: "  // edges is sorted by weight, lightest first." },
    { id: "makeParent", text: "  const parent = [];" },
    { id: "clear", text: "  for (let node = 0; node < nodeCount; node++) {" },
    { id: "clearOne", text: "    parent[node] = node;" },
    { text: "  }" },
    { id: "makeTree", text: "  const tree = [];" },
    { id: "each", text: "  for (let i = 0; i < edges.length; i++) {" },
    { id: "takeEdge", text: "    const edge = edges[i];" },
    { id: "findFrom", text: "    const rootA = find(parent, edge.from);" },
    { id: "findTo", text: "    const rootB = find(parent, edge.to);" },
    { text: "    // Same root: one group, so it would close a loop." },
    { id: "differ", text: "    if (rootA !== rootB) {" },
    { id: "join", text: "      parent[rootA] = rootB;" },
    { id: "keep", text: "      tree[tree.length] = edge;" },
    { text: "    }" },
    { text: "  }" },
    { id: "done", text: "  return tree;" },
    { text: "}" },
    { text: "" },
    { text: "// Follows parents up to the root of node's group." },
    ...find,
  ];
}

const iterativeFind: CodeLine[] = [
  { text: "function find(parent, node) {" },
  { id: "climbCheck", text: "  while (parent[node] !== node) {" },
  { id: "climb", text: "    node = parent[node];" },
  { text: "  }" },
  { id: "root", text: "  return node;" },
  { text: "}" },
];

const recursiveFind: CodeLine[] = [
  { text: "function find(parent, node) {" },
  { id: "isRoot", text: "  if (parent[node] === node) return node;" },
  { id: "climbUp", text: "  return find(parent, parent[node]);" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope or not set yet. */
interface Locals {
  nodeCount: number;
  edges: WeightedEdge[];
  parent?: number[];
  node?: number;
  i?: number;
  edge?: WeightedEdge;
  rootA?: number;
  rootB?: number;
  tree?: WeightedEdge[];
  [name: string]: unknown;
}

interface Context {
  input: GraphInput;
  parent: number[];
  /** The edge being tried, by its place in the sorted list. */
  trying: number | null;
  /** Edges by edgeKey: kept in the tree, or left out because they would close a loop. */
  kept: Set<string>;
  skipped: Set<string>;
  /** The node find is at, while it climbs. */
  climbing: number | null;
  total: number;
}

const name = (edge: WeightedEdge) => `${edge.from}–${edge.to}`;

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { nodeCount, edges, node = 0, i = 0, rootA = 0, rootB = 0 } = before;
  const parent = before.parent ?? [];
  const edge = before.edge;
  if (after.parent) context.parent = after.parent;
  context.climbing = null;

  switch (id) {
    case "makeParent":
      return "parent will say, for each node, which node it hangs from. A node that is its own parent is the root of its group.";
    case "clear":
      return node < nodeCount ? `Go to node ${node}.` : "Every node is a group of its own.";
    case "clearOne":
      return `${node} is its own parent, alone in its group.`;
    case "makeTree":
      return "tree will hold the edges kept.";
    case "each":
      if (i < edges.length) {
        context.trying = i;
        return i === 0 ? `Try the edges from lightest to heaviest. The lightest is ${name(edges[i])}, of weight ${edges[i].weight}.` : `Next lightest, ${name(edges[i])}, of weight ${edges[i].weight}.`;
      }
      context.trying = null;
      return `Every edge has been tried. The tree has ${context.kept.size} edge${context.kept.size === 1 ? "" : "s"}, weighing ${context.total} in all.`;
    case "takeEdge":
      return `Take ${name(edges[i])}.`;
    case "findFrom":
      return `Call find to get the root of ${edge!.from}'s group.`;
    case "findTo":
      return `${edge!.from}'s root is ${rootA}. Call find to get the root of ${edge!.to}'s group.`;
    case "climbCheck":
      context.climbing = node;
      return parent[node] === node ? `${node} is its own parent, so it is the root.` : `${node} hangs from ${parent[node]}, so it is not the root.`;
    case "climb":
      context.climbing = parent[node];
      return `Go up to ${parent[node]}.`;
    case "root":
      context.climbing = node;
      return `Return ${node}.`;
    case "isRoot":
      context.climbing = node;
      return parent[node] === node ? `${node} is its own parent, so it is the root. Return it.` : `${node} hangs from ${parent[node]}, so it is not the root.`;
    case "climbUp":
      context.climbing = parent[node];
      return `Call find on ${parent[node]}, one step up.`;
    case "differ":
      // An edge left out now would close a loop for good, since groups only ever grow.
      if (rootA === rootB) context.skipped.add(edgeKey(edge!.from, edge!.to));
      return rootA !== rootB
        ? `${edge!.to}'s root is ${rootB}. The roots differ, so ${edge!.from} and ${edge!.to} are in different groups and the edge closes no loop.`
        : `${edge!.to}'s root is ${rootB} too. They are already joined, so this edge would close a loop. Leave it out.`;
    case "join":
      return `Join the groups: hang ${rootA} from ${rootB}.`;
    case "keep":
      context.kept.add(edgeKey(edge!.from, edge!.to));
      context.total += edge!.weight;
      return `Keep ${name(edge!)} in the tree.`;
    case "done":
      return `Return the tree: ${(before.tree ?? []).map(name).join(", ")}.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(_after: Locals, context: Context): GraphFrame {
  const { input, parent } = context;
  const edges = sortedEdges(input);
  const trying = context.trying === null ? null : edges[context.trying];
  const inTree = new Set<number>();
  for (const key of context.kept) for (const part of key.split("-")) inTree.add(Number(part));
  const tone = (node: number): Tone => {
    if (node === context.climbing) return "current";
    if (trying && (node === trying.from || node === trying.to)) return "compare";
    if (inTree.has(node)) return "visited";
    return "idle";
  };
  const tryingKey = trying ? edgeKey(trying.from, trying.to) : null;
  const toTry = context.trying === null ? [] : edges.slice(context.trying + 1);
  return {
    // Under each node that hangs from another, the node it hangs from.
    nodes: placeNodes(input.nodeCount, tone, (node) => (parent[node] !== undefined && parent[node] !== node ? `↑${parent[node]}` : undefined)),
    edges: edgeList(input).map(({ from, to, weight }) => {
      const key = edgeKey(from, to);
      const edgeTone = key === tryingKey ? "checking" : context.kept.has(key) ? "tree" : context.skipped.has(key) ? "skipped" : "idle";
      return { from, to, label: String(weight), tone: edgeTone };
    }),
    order: [],
    strips: [
      { label: "Still to try", hint: "lightest first", items: toTry.map(name), tone: "idle", byPosition: false },
      { label: "Tree", hint: "edges kept", items: edges.filter((e) => context.kept.has(edgeKey(e.from, e.to))).map(name), tone: "visited", byPosition: false },
    ],
    count: { value: context.total, label: "total weight" },
  };
}

/** The edges, lightest first. Equal weights keep the order they were typed in. */
function sortedEdges(input: GraphInput) {
  return [...edgeList(input)].sort((a, b) => a.weight - b.weight);
}

const explainer = {
  watch: ["nodeCount", "edges", "parent", "node", "i", "edge", "rootA", "rootB", "tree"],
  start: (input: GraphInput): Context => ({
    input,
    parent: [],
    trying: null,
    kept: new Set(),
    skipped: new Set(),
    climbing: null,
    total: 0,
  }),
  args: (input: GraphInput) => [input.nodeCount, sortedEdges(input)],
  finish: (returned: unknown, input: GraphInput): Locals => ({ nodeCount: input.nodeCount, edges: sortedEdges(input), tree: returned as WeightedEdge[] }),
  explain,
  draw,
};

const iterative = listing(iterativeFind);
const recursive = listing(recursiveFind);

export const kruskal: GraphAlgorithm = {
  slug: "kruskal",
  name: "Kruskal's minimum spanning tree",
  summary:
    "Join every node using the lightest edges possible. Try edges from lightest to heaviest, and keep each one unless it would close a loop.",
  // Sorting the edges takes the most time. Union-find with no balancing can be slow on long chains, as here.
  time: { best: "O(E log E)", worst: "O(E · V)" },
  fact: { label: "Picks edges", value: "Lightest first" },
  weighted: true,
  usesStart: false,
  legend: [
    { tone: "current", label: "find is here" },
    { tone: "compare", label: "Ends of the edge" },
    { tone: "visited", label: "In the tree" },
  ],
  variants: [
    { id: "iterative", label: "Iterative", space: "O(V)", code: iterative, run: traced(iterative, explainer) },
    // find's calls stack up as tall as the group's tree.
    { id: "recursive", label: "Recursive", space: "O(V)", code: recursive, run: traced(recursive, explainer) },
  ],
};
