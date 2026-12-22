import type { PageAlgorithm, Tone } from "./sort-frame";

/** The most nodes a graph can have. Each one has a fixed place on the stage. */
export const MAX_NODES = 10;

/**
 * Where node n is drawn, in a box 100 wide and 82 tall: one node on top, then rows of two, four and three.
 * Fixed places mean a typed graph always looks the same, and the picture never jumps between steps.
 */
export const LAYOUT: { x: number; y: number }[] = [
  { x: 50, y: 8 },
  { x: 24, y: 26 },
  { x: 76, y: 26 },
  { x: 10, y: 50 },
  { x: 38, y: 50 },
  { x: 62, y: 50 },
  { x: 90, y: 50 },
  { x: 24, y: 74 },
  { x: 50, y: 74 },
  { x: 76, y: 74 },
];

/**
 * Pairs of nodes that sit close together. Random graphs only use these, so their edges stay short and rarely cross.
 * Typed graphs can join any two nodes.
 */
export const NEARBY: [number, number][] = [];
for (let a = 0; a < MAX_NODES; a++) {
  for (let b = a + 1; b < MAX_NODES; b++) {
    if (Math.hypot(LAYOUT[a].x - LAYOUT[b].x, LAYOUT[a].y - LAYOUT[b].y) < 32) NEARBY.push([a, b]);
  }
}

export interface GraphInput {
  /** Nodes are numbered 0 to nodeCount - 1. */
  nodeCount: number;
  /** Each edge joins two nodes, both ways. In a directed graph it goes from the first node to the second only. */
  edges: [number, number][];
  /** How long each edge is, in the same order as edges. Only weighted graphs have them. */
  weights?: number[];
  start: number;
}

/** The graph as the listings take it: graph[node] lists the node's neighbours, smallest first. */
export function adjacency({ nodeCount, edges }: GraphInput): number[][] {
  const graph: number[][] = Array.from({ length: nodeCount }, () => []);
  for (const [a, b] of edges) {
    graph[a].push(b);
    graph[b].push(a);
  }
  for (const neighbours of graph) neighbours.sort((x, y) => x - y);
  return graph;
}

/** A weighted graph as the listing takes it: graph[node] lists { to, weight } for each neighbour, nearest number first. */
export function weightedAdjacency({ nodeCount, edges, weights = [] }: GraphInput): { to: number; weight: number }[][] {
  const graph: { to: number; weight: number }[][] = Array.from({ length: nodeCount }, () => []);
  edges.forEach(([a, b], n) => {
    const weight = weights[n] ?? 1;
    graph[a].push({ to: b, weight });
    graph[b].push({ to: a, weight });
  });
  for (const neighbours of graph) neighbours.sort((x, y) => x.to - y.to);
  return graph;
}

/** One edge as the listings that take a list of edges see it. */
export interface WeightedEdge {
  from: number;
  to: number;
  weight: number;
}

/** The edges as a list, each with its weight, in the order they were typed. */
export function edgeList({ edges, weights = [] }: GraphInput): WeightedEdge[] {
  return edges.map(([from, to], n) => ({ from, to, weight: weights[n] ?? 1 }));
}

/** A directed graph as the listing takes it: graph[node] lists the nodes its edges point to, smallest first. */
export function outgoing({ nodeCount, edges }: GraphInput): number[][] {
  const graph: number[][] = Array.from({ length: nodeCount }, () => []);
  for (const [a, b] of edges) graph[a].push(b);
  for (const next of graph) next.sort((x, y) => x - y);
  return graph;
}

/** skipped is an edge that was looked at and left out, drawn faint and dashed. */
export type EdgeTone = "idle" | "checking" | "tree" | "skipped";

/** A row of small tiles under the graph, such as a queue. Tiles hold node numbers, or short text such as an edge. */
export interface GraphStrip {
  label: string;
  hint: string;
  items: (number | string)[];
  tone: Tone;
  /** True when an item can be in the list twice, so the stage tells entries apart by position. */
  byPosition: boolean;
}

/** A table of distances from every node to every node, with the cells in play marked. */
export interface DistanceMatrix {
  /** values[i][j] is the distance from i to j so far. */
  values: number[][];
  /** The node paths may now go through. Its row and column are marked. */
  through: number | null;
  /** The cell being improved, and the two cells added up to try it. */
  target: [number, number] | null;
  parts: [number, number][];
  /** The cell that just changed. */
  changed: [number, number] | null;
}

/** One picture of a graph search. */
export interface GraphFrame {
  /** note is a short line under the node, such as its distance. */
  nodes: { id: number; x: number; y: number; tone: Tone; note?: string }[];
  /** label sits on the edge, such as its weight. */
  edges: { from: number; to: number; tone: EdgeTone; label?: string }[];
  /** The nodes waiting their turn: the queue, the stack or the call stack. Left out when strips are given. */
  waiting?: {
    label: string;
    hint: string;
    items: number[];
    /** True when a node can be in the list twice, so the stage tells entries apart by position, not by node. */
    byPosition: boolean;
  };
  /** The nodes in the order they were visited. */
  order: number[];
  /** What the order strip is called. "Visited" if left out. */
  orderLabel?: string;
  /** When present, these strips are shown instead of the waiting and order strips. */
  strips?: GraphStrip[];
  /** True when each edge goes one way, drawn with an arrow. */
  directed?: boolean;
  /** Floyd-Warshall's table of distances, drawn beside the graph. */
  matrix?: DistanceMatrix;
  /** The running total beside the sentence. How many nodes were visited if left out. */
  count?: { value: number; label: string };
}

export type GraphAlgorithm = PageAlgorithm<GraphInput, GraphFrame> & {
  /** One more fact for the page's header, such as what holds the nodes waiting their turn. */
  fact: { label: string; value: string };
  /** True when every edge has a weight, as shortest paths need. */
  weighted?: boolean;
  /** True when each edge goes one way only. */
  directed?: boolean;
  /** True when weights may be negative or 0. */
  negativeWeights?: boolean;
  /** False when the algorithm has no start node, such as Kruskal's. True if left out. */
  usesStart?: boolean;
  /** True when the graph must have no loops, as a topological order needs. */
  acyclic?: boolean;
  /** The most nodes the input may have, when it must be fewer than MAX_NODES. */
  maxNodes?: number;
  /** The graph the page starts with, when the usual one would not suit. */
  sample?: GraphInput;
};

/** Where each node sits, with its tone and note: the part of the picture every graph algorithm draws the same way. */
export function placeNodes(nodeCount: number, tone: (node: number) => Tone, note?: (node: number) => string | undefined) {
  return Array.from({ length: nodeCount }, (_, id) => ({ id, ...LAYOUT[id], tone: tone(id), note: note?.(id) }));
}

/** A distance as a node's note: infinity until the node is reached. */
export const distanceNote = (distance: number | undefined) =>
  distance === undefined ? undefined : distance === Infinity ? "∞" : String(distance);

export const edgeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** What a search knows at one step, by node. Each search fills it in its own way. */
export interface GraphView {
  current: number | null;
  /** The neighbour being checked. */
  checking: number | null;
  /** Nodes in the queue or stack. One that was visited since it went in is shown as visited. */
  waiting: number[];
  order: number[];
  /** Nodes whose call has not finished, in recursive depth-first search. Shown as waiting even though visited. */
  exploring?: number[];
  /** Edges the search travelled along to find a node, by edgeKey. */
  tree: Set<string>;
}

/** Turns what the search knows into a picture. A node shows the most important thing about it. */
export function drawGraph(input: GraphInput, view: GraphView, waiting: GraphFrame["waiting"]): GraphFrame {
  const waits = new Set(view.waiting);
  const exploring = new Set(view.exploring);
  const done = new Set(view.order);
  const tone = (node: number): Tone => {
    if (node === view.current) return "current";
    if (node === view.checking) return "compare";
    if (exploring.has(node) || (waits.has(node) && !done.has(node))) return "waiting";
    if (done.has(node)) return "visited";
    return "idle";
  };
  const checkingEdge = view.current !== null && view.checking !== null ? edgeKey(view.current, view.checking) : null;
  return {
    nodes: Array.from({ length: input.nodeCount }, (_, id) => ({ id, ...LAYOUT[id], tone: tone(id) })),
    edges: input.edges.map(([from, to]) => {
      const key = edgeKey(from, to);
      return { from, to, tone: key === checkingEdge ? "checking" : view.tree.has(key) ? "tree" : "idle" };
    }),
    waiting,
    order: [...view.order],
  };
}
