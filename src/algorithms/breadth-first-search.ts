import type { CodeLine } from "@/engine/types";
import { adjacency, drawGraph, edgeKey, type GraphAlgorithm, type GraphFrame, type GraphInput } from "./graph-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

const iterative: CodeLine[] = [
  { text: "function breadthFirstSearch(graph, start) {" },
  { id: "makeVisited", text: "  const visited = [];" },
  { id: "clear", text: "  for (let node = 0; node < graph.length; node++) {" },
  { id: "clearOne", text: "    visited[node] = false;" },
  { text: "  }" },
  { id: "makeOrder", text: "  const order = [];" },
  { text: "  // Nodes wait in the queue: first in, first out." },
  { id: "makeQueue", text: "  const queue = [];" },
  { id: "startHead", text: "  let head = 0;" },
  { id: "queueStart", text: "  queue[queue.length] = start;" },
  { id: "markStart", text: "  visited[start] = true;" },
  { text: "" },
  { id: "loop", text: "  while (head < queue.length) {" },
  { id: "dequeue", text: "    const node = queue[head];" },
  { id: "moveHead", text: "    head++;" },
  { id: "visit", text: "    order[order.length] = node;" },
  { id: "scan", text: "    for (let i = 0; i < graph[node].length; i++) {" },
  { id: "neighbour", text: "      const next = graph[node][i];" },
  { id: "check", text: "      if (!visited[next]) {" },
  { id: "mark", text: "        visited[next] = true;" },
  { id: "enqueue", text: "        queue[queue.length] = next;" },
  { text: "      }" },
  { text: "    }" },
  { text: "  }" },
  { id: "done", text: "  return order;" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope or not set yet. */
interface Locals {
  graph: number[][];
  start: number;
  visited?: boolean[];
  order?: number[];
  queue?: number[];
  head?: number;
  node?: number;
  i?: number;
  next?: number;
  [name: string]: unknown;
}

interface Context {
  input: GraphInput;
  current: number | null;
  checking: number | null;
  waiting: number[];
  order: number[];
  tree: Set<string>;
}

const listOf = (nodes: number[]) => nodes.join(", ");

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { graph, start, visited = [], order = [], queue = [], head = 0, node = 0, i = 0, next = 0 } = before;

  // What the next step shows. After the last line only the returned order is left, so the rest stays as it was.
  if (after.order) context.order = after.order;
  if (after.queue) context.waiting = after.queue.slice(after.head ?? 0);

  switch (id) {
    case "makeVisited":
      return "Make a list that remembers which nodes have been seen.";
    case "clear":
      return node < graph.length ? `Go to node ${node}.` : "No node has been seen yet.";
    case "clearOne":
      return `Node ${node} has not been seen yet.`;
    case "makeOrder":
      return "Make an empty list for the order the nodes are visited in.";
    case "makeQueue":
      return "Make an empty queue. Nodes wait here, and the first one in is the first one out.";
    case "startHead":
      return "head marks the front of the queue.";
    case "queueStart":
      return `Put the start node, ${start}, in the queue.`;
    case "markStart":
      return `Mark ${start} as seen, so it never goes in the queue twice.`;
    case "loop":
      return head < queue.length ? `The queue holds ${listOf(queue.slice(head))}.` : "The queue is empty, so every node that can be reached has been visited.";
    case "dequeue":
      context.current = queue[head];
      return `Take ${queue[head]} from the front of the queue.`;
    case "moveHead":
      return "Move head past it.";
    case "visit":
      return `Visit ${node}. It is number ${order.length + 1} in the order.`;
    case "scan":
      if (i < graph[node].length) return i === 0 ? `Look at the neighbours of ${node}, one by one.` : `Go to ${node}'s next neighbour.`;
      context.current = null;
      context.checking = null;
      return `Every neighbour of ${node} has been checked.`;
    case "neighbour":
      context.checking = graph[node][i];
      return `${graph[node][i]} is a neighbour of ${node}.`;
    case "check":
      if (visited[next]) {
        return `${next} has been seen already, so skip it.`;
      }
      return `${next} has not been seen yet.`;
    case "mark":
      context.tree.add(edgeKey(node, next));
      return `Mark ${next} as seen. It was found from ${node}.`;
    case "enqueue":
      return `Add ${next} to the back of the queue.`;
    case "done":
      context.current = null;
      context.checking = null;
      return `Return the order: ${listOf(order)}.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(_after: Locals, context: Context): GraphFrame {
  return drawGraph(context.input, context, { label: "Queue", hint: "front first", items: context.waiting, byPosition: false });
}

export const breadthFirstExplainer = {
  watch: ["graph", "start", "visited", "order", "queue", "head", "node", "i", "next"],
  start: (input: GraphInput): Context => ({ input, current: null, checking: null, waiting: [], order: [], tree: new Set() }),
  args: (input: GraphInput) => [adjacency(input), input.start],
  finish: (returned: unknown, input: GraphInput): Locals => ({ graph: adjacency(input), start: input.start, order: returned as number[] }),
  explain,
  draw,
};

export const breadthFirstSearch: GraphAlgorithm = {
  slug: "breadth-first-search",
  name: "Breadth-first search",
  summary:
    "Visit the start node, then all its neighbours, then all of theirs. Nodes wait in a queue, so the search spreads out in rings, nearest first.",
  time: { best: "O(V + E)", worst: "O(V + E)" },
  fact: { label: "Keeps nodes in a", value: "Queue" },
  legend: [
    { tone: "current", label: "Being visited" },
    { tone: "compare", label: "Neighbour being checked" },
    { tone: "waiting", label: "In the queue" },
    { tone: "visited", label: "Visited" },
  ],
  variants: [{ id: "iterative", label: "Iterative", space: "O(V)", code: iterative, run: traced(iterative, breadthFirstExplainer) }],
};
