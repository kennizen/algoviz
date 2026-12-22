import type { CodeLine } from "@/engine/types";
import { adjacency, drawGraph, edgeKey, type GraphAlgorithm, type GraphFrame, type GraphInput } from "./graph-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** Both versions start by marking every node as not seen. */
const setUp: CodeLine[] = [
  { id: "makeVisited", text: "  const visited = [];" },
  { id: "clear", text: "  for (let node = 0; node < graph.length; node++) {" },
  { id: "clearOne", text: "    visited[node] = false;" },
  { text: "  }" },
  { id: "makeOrder", text: "  const order = [];" },
];

const iterative: CodeLine[] = [
  { text: "function depthFirstSearch(graph, start) {" },
  ...setUp,
  { text: "  // Nodes wait on the stack: last in, first out." },
  { id: "makeStack", text: "  const stack = [];" },
  { id: "startTop", text: "  let top = 0;" },
  { id: "pushStart", text: "  stack[top] = start;" },
  { id: "growStart", text: "  top++;" },
  { text: "" },
  { id: "loop", text: "  while (top > 0) {" },
  { id: "pop", text: "    top--;" },
  { id: "take", text: "    const node = stack[top];" },
  { id: "seen", text: "    if (visited[node]) continue;" },
  { id: "mark", text: "    visited[node] = true;" },
  { id: "visit", text: "    order[order.length] = node;" },
  { text: "    // Push in reverse: the smallest comes off first." },
  { id: "scan", text: "    for (let i = graph[node].length - 1; i >= 0; i--) {" },
  { id: "neighbour", text: "      const next = graph[node][i];" },
  { id: "check", text: "      if (!visited[next]) {" },
  { id: "push", text: "        stack[top] = next;" },
  { id: "grow", text: "        top++;" },
  { text: "      }" },
  { text: "    }" },
  { text: "  }" },
  { id: "done", text: "  return order;" },
  { text: "}" },
];

const recursive: CodeLine[] = [
  { text: "function depthFirstSearch(graph, start) {" },
  ...setUp,
  { id: "first", text: "  explore(graph, start, visited, order);" },
  { id: "done", text: "  return order;" },
  { text: "}" },
  { text: "" },
  { text: "// Visit node, then dive into each new neighbour." },
  { text: "function explore(graph, node, visited, order) {" },
  { id: "mark", text: "  visited[node] = true;" },
  { id: "visit", text: "  order[order.length] = node;" },
  { id: "scan", text: "  for (let i = 0; i < graph[node].length; i++) {" },
  { id: "neighbour", text: "    const next = graph[node][i];" },
  { id: "check", text: "    if (!visited[next]) {" },
  { id: "dive", text: "      explore(graph, next, visited, order);" },
  { text: "    }" },
  { text: "  }" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope or not set yet. */
interface Locals {
  graph: number[][];
  start: number;
  visited?: boolean[];
  order?: number[];
  stack?: number[];
  top?: number;
  node?: number;
  i?: number;
  next?: number;
  [name: string]: unknown;
}

interface Context {
  input: GraphInput;
  current: number | null;
  checking: number | null;
  /** The loop version's stack, bottom first. */
  waiting: number[];
  /** The recursive version's unfinished calls, outermost first. */
  calls: number[];
  /** Which node pushed each stack entry, by position, so a visit knows the edge it came along. */
  pushedBy: number[];
  order: number[];
  tree: Set<string>;
  recursive: boolean;
}

const listOf = (nodes: number[]) => nodes.join(", ");

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { graph, start, visited = [], order = [], stack = [], top = 0, node = 0, i = 0, next = 0 } = before;

  // What the next step shows. After the last line only the returned order is left, so the rest stays as it was.
  if (after.order) context.order = after.order;
  if (after.stack) context.waiting = after.stack.slice(0, after.top ?? 0);

  switch (id) {
    // Setting up, in both versions.
    case "makeVisited":
      return "Make a list that remembers which nodes have been visited.";
    case "clear":
      return node < graph.length ? `Go to node ${node}.` : "No node has been visited yet.";
    case "clearOne":
      return `Node ${node} has not been visited yet.`;
    case "makeOrder":
      return "Make an empty list for the order the nodes are visited in.";

    // The loop version.
    case "makeStack":
      return "Make an empty stack. Nodes wait here, and the last one in is the first one out.";
    case "startTop":
      return "top counts the nodes on the stack.";
    case "pushStart":
      return `Put the start node, ${start}, on the stack.`;
    case "growStart":
      return "The stack holds one node now.";
    case "loop":
      return top > 0 ? `The stack holds ${listOf(stack.slice(0, top))}, top last.` : "The stack is empty, so every node that can be reached has been visited.";
    case "pop":
      return `Take the top node, ${stack[top - 1]}, off the stack.`;
    case "take":
      context.current = stack[top];
      return `The node to look at is ${stack[top]}.`;
    case "seen":
      if (visited[node]) {
        context.current = null;
        return `${node} was visited already, so skip it.`;
      }
      return `${node} has not been visited yet.`;
    case "push":
      context.pushedBy[top] = node;
      return `Push ${next} onto the stack.`;
    case "grow":
      return "The stack is one node taller.";

    // The recursive version.
    case "first":
      return `Explore from the start node, ${start}.`;
    case "dive":
      context.tree.add(edgeKey(node, next));
      return `Go deeper: explore ${next} before ${node}'s other neighbours.`;

    // Visiting, in both versions.
    case "mark":
      if (context.recursive) {
        context.calls.push(node);
        context.current = node;
      } else if (context.pushedBy[top] !== undefined) {
        context.tree.add(edgeKey(context.pushedBy[top], node));
      }
      return `Mark ${node} as visited.`;
    case "visit":
      return `Visit ${node}. It is number ${order.length + 1} in the order.`;
    case "scan": {
      const more = context.recursive ? i < graph[node].length : i >= 0;
      if (more) {
        // In the recursive version, coming back from a deeper call makes this node the current one again.
        context.current = node;
        const firstLook = context.recursive ? i === 0 : i === graph[node].length - 1;
        return firstLook ? `Look at the neighbours of ${node}, one by one.` : `Go to ${node}'s next neighbour.`;
      }
      context.checking = null;
      if (context.recursive) {
        context.calls.pop();
        context.current = context.calls.length > 0 ? context.calls[context.calls.length - 1] : null;
        return context.calls.length > 0
          ? `Every neighbour of ${node} has been explored, so go back to ${context.current}.`
          : `Every neighbour of ${node} has been explored. The search is back where it started.`;
      }
      context.current = null;
      return `Every unvisited neighbour of ${node} is on the stack.`;
    }
    case "neighbour":
      context.checking = graph[node][i];
      return `${graph[node][i]} is a neighbour of ${node}.`;
    case "check":
      if (visited[next]) {
        context.checking = null;
        return `${next} was visited already, so skip it.`;
      }
      return `${next} has not been visited yet.`;
    case "done":
      context.current = null;
      context.checking = null;
      return `Return the order: ${listOf(order)}.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(_after: Locals, context: Context): GraphFrame {
  if (context.recursive) {
    // Every call but the current one is waiting for a deeper call to finish.
    const exploring = context.calls.slice(0, -1);
    return drawGraph(context.input, { ...context, waiting: [], exploring }, { label: "Call stack", hint: "outermost first", items: [...context.calls], byPosition: true });
  }
  return drawGraph(context.input, context, { label: "Stack", hint: "top last", items: context.waiting, byPosition: true });
}

const explainer = (recursive: boolean) => ({
  watch: ["graph", "start", "visited", "order", "stack", "top", "node", "i", "next"],
  start: (input: GraphInput): Context => ({
    input,
    current: null,
    checking: null,
    waiting: [],
    calls: [],
    pushedBy: [],
    order: [],
    tree: new Set(),
    recursive,
  }),
  args: (input: GraphInput) => [adjacency(input), input.start],
  finish: (returned: unknown, input: GraphInput): Locals => ({ graph: adjacency(input), start: input.start, order: returned as number[] }),
  explain,
  draw,
});

export const depthFirstSearch: GraphAlgorithm = {
  slug: "depth-first-search",
  name: "Depth-first search",
  summary:
    "From the start node, keep going to an unvisited neighbour for as long as you can. At a dead end, go back to the last node that still has one.",
  time: { best: "O(V + E)", worst: "O(V + E)" },
  fact: { label: "Keeps nodes in a", value: "Stack" },
  // The recursive version is how depth-first search is usually taught: dive in, then come back.
  pageVariant: "recursive",
  legend: [
    { tone: "current", label: "Being visited" },
    { tone: "compare", label: "Neighbour being checked" },
    { tone: "waiting", label: "On the stack" },
    { tone: "visited", label: "Visited" },
  ],
  variants: [
    // The stack can hold a node more than once, once for each visited neighbour that pushed it.
    { id: "iterative", label: "Iterative", space: "O(E)", code: iterative, run: traced(iterative, explainer(false)) },
    { id: "recursive", label: "Recursive", space: "O(V)", code: recursive, run: traced(recursive, explainer(true)) },
  ],
};
