import type { CodeLine } from "@/engine/types";
import { edgeKey, outgoing, placeNodes, type GraphAlgorithm, type GraphFrame, type GraphInput } from "./graph-frame";
import type { Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** Kahn's algorithm: a node can go once nothing points to it, and taking it away frees the nodes it points to. */
const iterative: CodeLine[] = [
  { text: "function topologicalSort(graph) {" },
  { text: "  // Count the edges coming into each node." },
  { id: "makeIncoming", text: "  const incoming = [];" },
  { id: "clear", text: "  for (let node = 0; node < graph.length; node++) {" },
  { id: "clearOne", text: "    incoming[node] = 0;" },
  { text: "  }" },
  { id: "countFrom", text: "  for (let node = 0; node < graph.length; node++) {" },
  { id: "countEdge", text: "    for (let i = 0; i < graph[node].length; i++) {" },
  { id: "countOne", text: "      incoming[graph[node][i]]++;" },
  { text: "    }" },
  { text: "  }" },
  { text: "  // A node with nothing coming in can go next." },
  { id: "makeQueue", text: "  const queue = [];" },
  { id: "findFree", text: "  for (let node = 0; node < graph.length; node++) {" },
  { id: "isFree", text: "    if (incoming[node] === 0) {" },
  { id: "queueFree", text: "      queue[queue.length] = node;" },
  { text: "    }" },
  { text: "  }" },
  { id: "makeOrder", text: "  const order = [];" },
  { id: "startHead", text: "  let head = 0;" },
  { id: "loop", text: "  while (head < queue.length) {" },
  { id: "dequeue", text: "    const node = queue[head];" },
  { id: "moveHead", text: "    head++;" },
  { id: "take", text: "    order[order.length] = node;" },
  { text: "    // Take away its edges. Some nodes may be free now." },
  { id: "scan", text: "    for (let i = 0; i < graph[node].length; i++) {" },
  { id: "neighbour", text: "      const next = graph[node][i];" },
  { id: "removeEdge", text: "      incoming[next]--;" },
  { id: "nowFree", text: "      if (incoming[next] === 0) {" },
  { id: "enqueue", text: "        queue[queue.length] = next;" },
  { text: "      }" },
  { text: "    }" },
  { text: "  }" },
  { id: "done", text: "  return order;" },
  { text: "}" },
];

/** Depth-first: a node finishes only after everything it points to, so the reverse of the finishing order works. */
const recursive: CodeLine[] = [
  { text: "function topologicalSort(graph) {" },
  { id: "makeVisited", text: "  const visited = [];" },
  { id: "clear", text: "  for (let i = 0; i < graph.length; i++) {" },
  { id: "clearOne", text: "    visited[i] = false;" },
  { text: "  }" },
  { id: "makeFinished", text: "  const finished = [];" },
  { id: "each", text: "  for (let start = 0; start < graph.length; start++) {" },
  { id: "check", text: "    if (!visited[start]) {" },
  { id: "begin", text: "      visit(graph, start, visited, finished);" },
  { text: "    }" },
  { text: "  }" },
  { text: "  // The last to finish comes first, so flip it." },
  { id: "makeOrder", text: "  const order = [];" },
  { id: "flip", text: "  for (let i = finished.length - 1; i >= 0; i--) {" },
  { id: "flipOne", text: "    order[order.length] = finished[i];" },
  { text: "  }" },
  { id: "done", text: "  return order;" },
  { text: "}" },
  { text: "" },
  { text: "function visit(graph, node, visited, finished) {" },
  { id: "visit", text: "  visited[node] = true;" },
  { id: "scan", text: "  for (let i = 0; i < graph[node].length; i++) {" },
  { id: "neighbour", text: "    const next = graph[node][i];" },
  { id: "checkNext", text: "    if (!visited[next]) {" },
  { id: "goDeeper", text: "      visit(graph, next, visited, finished);" },
  { text: "    }" },
  { text: "  }" },
  { text: "  // All it points to is finished, so it can be too." },
  { id: "finish", text: "  finished[finished.length] = node;" },
  { text: "}" },
];

/** The listings' variables, as the tracer reads them. Any of them can be out of scope or not set yet. */
interface Locals {
  graph: number[][];
  incoming?: number[];
  node?: number;
  i?: number;
  queue?: number[];
  head?: number;
  order?: number[];
  next?: number;
  visited?: boolean[];
  finished?: number[];
  start?: number;
  [name: string]: unknown;
}

interface Context {
  input: GraphInput;
  incoming: number[] | null;
  queue: number[];
  head: number;
  order: number[];
  /** Depth-first only: nodes in the order their searches finished, and the calls still open, outermost first. */
  finished: number[];
  calls: number[];
  current: number | null;
  checking: number | null;
  /** Kahn's: edges taken away, as edgeKey. Depth-first: edges followed into a new call. */
  used: Set<string>;
  /** The edge being looked at, as [from, to]. */
  edge: [number, number] | null;
}

const listOf = (items: number[]) => items.join(", ");

function explainKahn({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { graph, node = 0, i = 0, next = 0 } = before;
  const incoming = before.incoming ?? [];
  if (after.incoming) context.incoming = after.incoming;
  if (after.queue) context.queue = after.queue;
  if (after.order) context.order = after.order;
  context.edge = null;
  context.checking = null;

  switch (id) {
    case "makeIncoming":
      return "incoming will hold how many edges point into each node.";
    case "clear":
      return node < graph.length ? `Go to node ${node}.` : "Every count starts at 0.";
    case "clearOne":
      return `No edges into ${node} have been counted yet.`;
    case "countFrom":
      context.current = node < graph.length ? node : null;
      if (node >= graph.length) return "Every edge has been counted.";
      return graph[node].length === 0 ? `${node} has no edges out.` : `Count the edges out of ${node}.`;
    case "countEdge":
      if (i < graph[node].length) {
        context.edge = [node, graph[node][i]];
        return `${node} points to ${graph[node][i]}.`;
      }
      return graph[node].length === 0 ? "Nothing to count." : `That is every edge out of ${node}.`;
    case "countOne":
      context.edge = [node, graph[node][i]];
      context.checking = graph[node][i];
      return `One more edge points into ${graph[node][i]}, which makes ${incoming[graph[node][i]] + 1}.`;
    case "makeQueue":
      context.current = null;
      return "The queue holds nodes with nothing pointing into them, ready to go.";
    case "findFree":
      context.checking = node < graph.length ? node : null;
      return node < graph.length ? `Look at ${node}.` : `${context.queue.length === 1 ? "One node is" : `${context.queue.length} nodes are`} free to start with.`;
    case "isFree":
      context.checking = node;
      return incoming[node] === 0 ? `Nothing points into ${node}, so it can go now.` : `${incoming[node]} edge${incoming[node] === 1 ? "" : "s"} still point${incoming[node] === 1 ? "s" : ""} into ${node}, so it has to wait.`;
    case "queueFree":
      return `Add ${node} to the back of the queue.`;
    case "makeOrder":
      return "Make an empty list for the order.";
    case "startHead":
      return "head marks the front of the queue.";
    case "loop":
      context.current = null;
      if (before.head! < (before.queue ?? []).length) return `The queue still has nodes. Take the one at the front, ${before.queue![before.head!]}.`;
      return context.order.length === graph.length
        ? "The queue is empty and every node is in the order."
        : "The queue is empty, but some nodes never got free.";
    case "dequeue":
      context.current = before.queue![before.head!];
      return `${before.queue![before.head!]} is next.`;
    case "moveHead":
      context.head = before.head! + 1;
      return "Move head past it.";
    case "take":
      return `Add ${node} to the order. Everything that points to it is already there.`;
    case "scan":
      if (i < graph[node].length) {
        context.checking = graph[node][i];
        context.edge = [node, graph[node][i]];
        return i === 0 ? `Take away each edge out of ${node}.` : `Next edge out of ${node}.`;
      }
      return graph[node].length === 0 ? `${node} has no edges out.` : `Every edge out of ${node} is gone.`;
    case "neighbour":
      context.checking = graph[node][i];
      context.edge = [node, graph[node][i]];
      return `${node} points to ${graph[node][i]}.`;
    case "removeEdge": {
      context.checking = next;
      context.used.add(edgeKey(node, next));
      const left = incoming[next] - 1;
      if (left === 0) return `Take that edge away. Nothing points into ${next} now.`;
      return `Take that edge away. ${left} edge${left === 1 ? " still points" : "s still point"} into ${next}.`;
    }
    case "nowFree":
      context.checking = next;
      return incoming[next] === 0 ? `Nothing points into ${next} any more, so it is free.` : `${next} still has to wait.`;
    case "enqueue":
      context.checking = next;
      return `Add ${next} to the back of the queue.`;
    case "done":
      return `Return the order: ${listOf(context.order)}. Every edge points from earlier to later in it.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

/** Follows the calls the way a debugger's call stack does: a new node is a new call, an older one means calls returned. */
function followCalls(calls: number[], node: number | undefined) {
  if (node === undefined) return [];
  const at = calls.indexOf(node);
  return at >= 0 ? calls.slice(0, at + 1) : [...calls, node];
}

function explainDepthFirst({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { graph, node = 0, i = 0, next = 0, start = 0 } = before;
  const visited = before.visited ?? [];
  const finished = before.finished ?? [];
  // node only exists inside visit, so it names the call that is running.
  context.calls = followCalls(context.calls, after.node);
  if (after.finished) context.finished = after.finished;
  if (after.order) context.order = after.order;
  context.edge = null;
  context.checking = null;

  switch (id) {
    case "makeVisited":
      return "visited marks the nodes already reached.";
    case "clear":
      return i < graph.length ? `Go to node ${i}.` : "No node has been visited yet.";
    case "clearOne":
      return `${i} has not been visited.`;
    case "makeFinished":
      return "finished will list the nodes in the order their searches end.";
    case "each":
      if (start < graph.length) {
        context.checking = start;
        return start === 0 ? "Search from each node in turn, if nothing has reached it yet. Try 0." : `Try ${start}.`;
      }
      return "Every node has been searched from.";
    case "check":
      context.checking = start;
      return visited[start] ? `${start} was already reached, so skip it.` : `${start} has not been reached, so search from it.`;
    case "begin":
      return `Call visit on ${start}.`;
    case "visit":
      return `Visit ${node}. Mark it as visited.`;
    case "scan":
      if (i < graph[node].length) {
        context.checking = graph[node][i];
        context.edge = [node, graph[node][i]];
        return i === 0 ? `Follow each edge out of ${node}.` : `Next edge out of ${node}.`;
      }
      return graph[node].length === 0 ? `${node} has no edges out.` : `Every edge out of ${node} has been followed.`;
    case "neighbour":
      context.checking = graph[node][i];
      context.edge = [node, graph[node][i]];
      return `${node} points to ${graph[node][i]}.`;
    case "checkNext":
      context.checking = next;
      context.edge = [node, next];
      return visited[next] ? `${next} was already visited, and it finished first.` : `${next} has not been visited, so go there first.`;
    case "goDeeper":
      context.used.add(edgeKey(node, next));
      return `Call visit on ${next}.`;
    case "finish":
      return `Everything ${node} points to has finished, so ${node} finishes. Add it to finished.`;
    case "makeOrder":
      return "A node finishes after everything it points to, so the last one to finish can go first. Make the order by reading finished backwards.";
    case "flip":
      return i >= 0 ? `Take ${finished[i]}, from position ${i} of finished.` : "Every node is in the order.";
    case "flipOne":
      return `Add ${finished[i]} to the order.`;
    case "done":
      return `Return the order: ${listOf(context.order)}. Every edge points from earlier to later in it.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function drawKahn(_after: Locals, context: Context): GraphFrame {
  const { input, incoming, order } = context;
  const waiting = context.queue.slice(context.head);
  const placed = new Set(order);
  const queued = new Set(waiting);
  const tone = (node: number): Tone => {
    if (node === context.current) return "current";
    if (node === context.checking) return "compare";
    if (placed.has(node)) return "visited";
    if (queued.has(node)) return "waiting";
    return "idle";
  };
  return {
    nodes: placeNodes(input.nodeCount, tone, (node) => (incoming && incoming[node] !== undefined ? `in ${incoming[node]}` : undefined)),
    edges: input.edges.map(([from, to]) => {
      const looking = context.edge !== null && context.edge[0] === from && context.edge[1] === to;
      return { from, to, tone: looking ? "checking" : context.used.has(edgeKey(from, to)) ? "skipped" : "idle" };
    }),
    directed: true,
    order: [...order],
    strips: [
      { label: "Queue", hint: "front first", items: waiting, tone: "waiting", byPosition: false },
      { label: "Order", hint: "so far", items: [...order], tone: "visited", byPosition: false },
    ],
    count: { value: order.length, label: "in the order" },
  };
}

function drawDepthFirst(_after: Locals, context: Context): GraphFrame {
  const { input, calls, finished, order } = context;
  const done = new Set(finished);
  const open = new Set(calls);
  const top = calls.length > 0 ? calls[calls.length - 1] : null;
  const tone = (node: number): Tone => {
    if (node === top) return "current";
    if (node === context.checking) return "compare";
    if (open.has(node)) return "waiting";
    if (done.has(node)) return "visited";
    return "idle";
  };
  const flipping = order.length > 0;
  return {
    nodes: placeNodes(input.nodeCount, tone),
    edges: input.edges.map(([from, to]) => {
      const looking = context.edge !== null && context.edge[0] === from && context.edge[1] === to;
      return { from, to, tone: looking ? "checking" : context.used.has(edgeKey(from, to)) ? "tree" : "idle" };
    }),
    directed: true,
    order: [...order],
    strips: [
      flipping
        ? { label: "Order", hint: "finished, backwards", items: [...order], tone: "visited", byPosition: false }
        : { label: "Call stack", hint: "outermost first", items: [...calls], tone: "waiting", byPosition: false },
      { label: "Finished", hint: "in order", items: [...finished], tone: "visited", byPosition: false },
    ],
    count: { value: finished.length, label: "finished" },
  };
}

const start = (input: GraphInput): Context => ({
  input,
  incoming: null,
  queue: [],
  head: 0,
  order: [],
  finished: [],
  calls: [],
  current: null,
  checking: null,
  used: new Set(),
  edge: null,
});

const args = (input: GraphInput) => [outgoing(input)];
const finish = (returned: unknown, input: GraphInput): Locals => ({ graph: outgoing(input), order: returned as number[] });

export const topologicalSort: GraphAlgorithm = {
  slug: "topological-sort",
  name: "Topological sort",
  summary:
    "Put the nodes in a line so that every edge points forward, like tasks that must wait for others. It only works when the edges make no loop.",
  time: { best: "O(V + E)", worst: "O(V + E)" },
  fact: { label: "Needs", value: "No loops" },
  directed: true,
  acyclic: true,
  usesStart: false,
  // 0 and 7 have nothing pointing into them, so both are free from the start.
  sample: {
    nodeCount: 8,
    edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [7, 3], [4, 5], [7, 4]],
    start: 0,
  },
  legend: [
    { tone: "current", label: "Being taken" },
    { tone: "compare", label: "Being looked at" },
    { tone: "waiting", label: "Ready, or call open" },
    { tone: "visited", label: "Placed" },
  ],
  variants: [
    {
      id: "iterative",
      label: "Iterative",
      space: "O(V)",
      code: iterative,
      run: traced(iterative, {
        watch: ["graph", "incoming", "node", "i", "queue", "head", "order", "next"],
        start,
        args,
        finish,
        explain: explainKahn,
        draw: drawKahn,
      }),
    },
    {
      id: "recursive",
      label: "Recursive",
      // The visited list, plus a call stack as deep as the longest path.
      space: "O(V)",
      code: recursive,
      run: traced(recursive, {
        watch: ["graph", "visited", "finished", "node", "i", "next", "order", "start"],
        start,
        args,
        finish,
        explain: explainDepthFirst,
        draw: drawDepthFirst,
      }),
    },
  ],
};
