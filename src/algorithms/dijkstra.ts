import type { CodeLine } from "@/engine/types";
import { edgeKey, LAYOUT, weightedAdjacency, type GraphAlgorithm, type GraphFrame, type GraphInput } from "./graph-frame";
import type { Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** Dijkstra's own version: each round, scan every node for the closest one not done yet. No priority queue needed. */
const iterative: CodeLine[] = [
  { text: "function dijkstra(graph, start) {" },
  { id: "makeDistance", text: "  const distance = [];" },
  { id: "makeDone", text: "  const done = [];" },
  { id: "clear", text: "  for (let node = 0; node < graph.length; node++) {" },
  { id: "clearDistance", text: "    distance[node] = Infinity;" },
  { id: "clearDone", text: "    done[node] = false;" },
  { text: "  }" },
  { id: "startZero", text: "  distance[start] = 0;" },
  { text: "" },
  { id: "round", text: "  for (let round = 0; round < graph.length; round++) {" },
  { text: "    // Pick the closest node that is not done." },
  { id: "startClosest", text: "    let closest = -1;" },
  { id: "startShortest", text: "    let shortest = Infinity;" },
  { id: "scan", text: "    for (let node = 0; node < graph.length; node++) {" },
  { id: "check", text: "      if (!done[node] && distance[node] < shortest) {" },
  { id: "pick", text: "        closest = node;" },
  { id: "keepShortest", text: "        shortest = distance[node];" },
  { text: "      }" },
  { text: "    }" },
  { id: "unreachable", text: "    if (closest === -1) break;" },
  { id: "finish", text: "    done[closest] = true;" },
  { text: "    // Try reaching each neighbour through it." },
  { id: "relax", text: "    for (let i = 0; i < graph[closest].length; i++) {" },
  { id: "neighbour", text: "      const next = graph[closest][i].to;" },
  { id: "weight", text: "      const weight = graph[closest][i].weight;" },
  { id: "tryPath", text: "      const through = distance[closest] + weight;" },
  { id: "better", text: "      if (through < distance[next]) {" },
  { id: "update", text: "        distance[next] = through;" },
  { text: "      }" },
  { text: "    }" },
  { text: "  }" },
  { id: "done", text: "  return distance;" },
  { text: "}" },
];

type Edge = { to: number; weight: number };

/** The listing's variables, as the tracer reads them. Any of them can be out of scope or not set yet. */
interface Locals {
  graph: Edge[][];
  start: number;
  distance?: number[];
  done?: boolean[];
  node?: number;
  round?: number;
  closest?: number;
  shortest?: number;
  i?: number;
  weight?: number;
  next?: number;
  through?: number;
  [name: string]: unknown;
}

interface Context {
  input: GraphInput;
  distance: number[];
  done: Set<number>;
  /** Nodes in the order they were done. */
  order: number[];
  /** While picking: the node being looked at, and the closest one so far. */
  looking: number | null;
  candidate: number | null;
  /** While trying neighbours: the node just done, and the neighbour being tried. */
  current: number | null;
  trying: number | null;
  /** The edge that gave each node its best distance so far, by node. Together they make the shortest paths. */
  via: Map<number, number>;
}

const far = (distance: number) => (distance === Infinity ? "infinity" : String(distance));

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { graph, start, distance = [], done = [], node = 0, round = 0, closest = -1, shortest = Infinity, i = 0, weight = 0, next = 0, through = 0 } = before;
  if (after.distance) context.distance = after.distance;

  switch (id) {
    case "makeDistance":
      return "distance will hold the shortest distance found so far from the start to each node.";
    case "makeDone":
      return "done marks the nodes whose shortest distance is final.";
    case "clear":
      return node < graph.length ? `Go to node ${node}.` : "No node has been reached yet.";
    case "clearDistance":
      return `Node ${node} has not been reached, so its distance is infinity.`;
    case "clearDone":
      return `Node ${node} is not done.`;
    case "startZero":
      return `The start, ${start}, is 0 away from itself.`;

    case "round":
      context.current = null;
      context.trying = null;
      return round < graph.length ? `Round ${round + 1}: find the closest node that is not done.` : "Every node has had its round.";
    case "startClosest":
      context.candidate = null;
      return "No closest node yet.";
    case "startShortest":
      return "The shortest distance so far is infinity, so any reached node beats it.";
    case "scan":
      if (node < graph.length) {
        context.looking = node;
        return `Look at node ${node}.`;
      }
      context.looking = null;
      return closest === -1
        ? "Every node not done is still infinitely far."
        : `The closest node not done is ${closest}, at ${distance[closest]}.`;
    case "check":
      if (done[node]) return `${node} is done already, so skip it.`;
      if (distance[node] === Infinity) return `${node} has not been reached yet, so skip it.`;
      if (distance[node] < shortest) {
        return closest === -1
          ? `${node} is ${distance[node]} away, the first reached node looked at.`
          : `${node} is ${distance[node]} away, less than ${shortest}.`;
      }
      return `${node} is ${distance[node]} away, not less than ${shortest}, so ${closest} stays the closest.`;
    case "pick":
      context.candidate = node;
      return `${node} is the closest so far.`;
    case "keepShortest":
      return `The shortest distance so far is ${distance[node]}.`;
    case "unreachable":
      if (closest === -1) {
        context.candidate = null;
        return "No other node can be reached. Stop.";
      }
      return `Nothing that is not done is closer than ${closest}, so its distance, ${distance[closest]}, is final.`;
    case "finish":
      context.candidate = null;
      context.current = closest;
      context.done.add(closest);
      context.order.push(closest);
      return `Mark ${closest} as done.`;
    case "relax":
      if (i < graph[closest].length) {
        return i === 0 ? `Try reaching each neighbour of ${closest} through it.` : `Next neighbour of ${closest}.`;
      }
      context.trying = null;
      return `Every neighbour of ${closest} has been tried.`;
    case "neighbour":
      context.trying = graph[closest][i].to;
      return `${graph[closest][i].to} is a neighbour of ${closest}.`;
    case "weight":
      return `The edge from ${closest} to ${next} is ${graph[closest][i].weight} long.`;
    case "tryPath":
      return `Through ${closest}, ${next} is ${distance[closest]} + ${weight} = ${distance[closest] + weight} away.`;
    case "better":
      return through < distance[next]
        ? `${through} is shorter than ${far(distance[next])}, the best so far.`
        : `${through} is not shorter than ${far(distance[next])}, so keep the old distance.`;
    case "update":
      context.via.set(next, closest);
      return `${next}'s distance is now ${through}.`;
    case "done":
      context.current = null;
      context.trying = null;
      return `Return the distances: ${distance.map((d, n) => `${n} is ${far(d)}`).join(", ")}.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(_after: Locals, context: Context): GraphFrame {
  const { input, distance, done } = context;
  const reached = (node: number) => distance[node] !== undefined && distance[node] !== Infinity;
  const tone = (node: number): Tone => {
    if (node === context.current || node === context.candidate) return "current";
    if (node === context.trying || node === context.looking) return "compare";
    if (done.has(node)) return "visited";
    if (reached(node)) return "waiting";
    return "idle";
  };
  const tree = new Set([...context.via].map(([to, from]) => edgeKey(from, to)));
  const tryingEdge = context.current !== null && context.trying !== null ? edgeKey(context.current, context.trying) : null;
  const waiting = Array.from({ length: input.nodeCount }, (_, n) => n)
    .filter((n) => reached(n) && !done.has(n))
    .sort((a, b) => distance[a] - distance[b]);

  return {
    nodes: Array.from({ length: input.nodeCount }, (_, id) => ({
      id,
      ...LAYOUT[id],
      tone: tone(id),
      note: distance[id] === undefined ? undefined : distance[id] === Infinity ? "∞" : String(distance[id]),
    })),
    edges: input.edges.map(([from, to], n) => {
      const key = edgeKey(from, to);
      return { from, to, label: String(input.weights?.[n] ?? 1), tone: key === tryingEdge ? "checking" : tree.has(key) ? "tree" : "idle" };
    }),
    waiting: { label: "Reached", hint: "nearest first", items: waiting, byPosition: false },
    order: [...context.order],
    orderLabel: "Done",
  };
}

const explainer = {
  watch: ["graph", "start", "distance", "done", "node", "round", "closest", "shortest", "i", "weight", "next", "through"],
  start: (input: GraphInput): Context => ({
    input,
    distance: [],
    done: new Set(),
    order: [],
    looking: null,
    candidate: null,
    current: null,
    trying: null,
    via: new Map(),
  }),
  args: (input: GraphInput) => [weightedAdjacency(input), input.start],
  finish: (returned: unknown, input: GraphInput): Locals => ({ graph: weightedAdjacency(input), start: input.start, distance: returned as number[] }),
  explain,
  draw,
};

export const dijkstra: GraphAlgorithm = {
  slug: "dijkstra",
  name: "Dijkstra's shortest path",
  summary:
    "Find the shortest distance from the start to every node. Each round, the closest node not done yet is final, and its neighbours may get shorter routes through it.",
  // Scanning every node each round, as here. A priority queue brings it down to O((V + E) log V).
  time: { best: "O(V²)", worst: "O(V²)" },
  fact: { label: "Picks next by", value: "Shortest distance" },
  weighted: true,
  legend: [
    { tone: "current", label: "Closest, being done" },
    { tone: "compare", label: "Being looked at" },
    { tone: "waiting", label: "Reached" },
    { tone: "visited", label: "Done" },
  ],
  variants: [{ id: "iterative", label: "Iterative", space: "O(V)", code: iterative, run: traced(iterative, explainer) }],
};
