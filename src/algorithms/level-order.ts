import type { CodeLine } from "@/engine/types";
import type { GraphFrame } from "./graph-frame";
import { buildTree, drawTree, type TreeAlgorithm, type TreeInput, type TreeNode } from "./tree";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** Breadth-first search on a tree. A tree has no loops, so nothing needs marking as seen. */
const iterative: CodeLine[] = [
  { text: "function levelOrder(root) {" },
  { id: "makeOrder", text: "  const order = [];" },
  { id: "emptyTree", text: "  if (root === null) return order;" },
  { text: "  // Nodes wait in the queue: first in, first out." },
  { id: "makeQueue", text: "  const queue = [];" },
  { id: "startHead", text: "  let head = 0;" },
  { id: "queueRoot", text: "  queue[queue.length] = root;" },
  { text: "" },
  { id: "loop", text: "  while (head < queue.length) {" },
  { id: "dequeue", text: "    const node = queue[head];" },
  { id: "moveHead", text: "    head++;" },
  { id: "take", text: "    order[order.length] = node.value;" },
  { id: "queueLeft", text: "    if (node.left !== null) {" },
  { id: "addLeft", text: "      queue[queue.length] = node.left;" },
  { text: "    }" },
  { id: "queueRight", text: "    if (node.right !== null) {" },
  { id: "addRight", text: "      queue[queue.length] = node.right;" },
  { text: "    }" },
  { text: "  }" },
  { id: "done", text: "  return order;" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. Any of them can be unset yet. */
interface Locals {
  root: TreeNode | null;
  order?: number[];
  queue?: TreeNode[];
  head?: number;
  node?: TreeNode;
  [name: string]: unknown;
}

interface Context {
  root: TreeNode | null;
  current: number | null;
  waiting: number[];
  order: number[];
  /** Edges from a node to a child it put in the queue, as [parent, child]. */
  used: [number, number][];
  checking: [number, number] | null;
}

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { root, queue = [], head = 0, node } = before;
  if (after.order) context.order = after.order;
  if (after.queue) context.waiting = after.queue.slice(after.head ?? 0).map((waiting) => waiting.value);
  context.checking = null;

  const hasChild = (side: "left" | "right") => {
    const child = node![side];
    return child ? `${node!.value} has a ${side} child, ${child.value}.` : `${node!.value} has no ${side} child.`;
  };
  const queueChild = (side: "left" | "right") => {
    const child = node![side]!;
    context.used.push([node!.value, child.value]);
    context.checking = [node!.value, child.value];
    return `Add ${child.value} to the back of the queue.`;
  };

  switch (id) {
    case "makeOrder":
      return "Make an empty list for the order the nodes are visited in.";
    case "emptyTree":
      return root === null ? "The tree is empty, so return the empty list." : "The tree is not empty, so there is something to visit.";
    case "makeQueue":
      return "Make an empty queue. Nodes wait here, and the first one in is the first one out.";
    case "startHead":
      return "head marks the front of the queue.";
    case "queueRoot":
      return `Put the root, ${root!.value}, in the queue.`;
    case "loop":
      context.current = null;
      return head < queue.length
        ? `The queue holds ${queue.slice(head).map((waiting) => waiting.value).join(", ")}.`
        : "The queue is empty, so every node has been visited, level by level.";
    case "dequeue":
      context.current = queue[head].value;
      return `Take ${queue[head].value} from the front of the queue.`;
    case "moveHead":
      return "Move head past it.";
    case "take":
      return `Write down ${node!.value}.`;
    case "queueLeft":
      return hasChild("left");
    case "addLeft":
      return queueChild("left");
    case "queueRight":
      return hasChild("right");
    case "addRight":
      return queueChild("right");
    case "done":
      context.current = null;
      return `Return the order: ${context.order.join(", ")}.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(_after: Locals, context: Context): GraphFrame {
  return drawTree(
    context.root,
    { current: context.current, waiting: context.waiting, order: context.order, path: context.used, checking: context.checking },
    { label: "Queue", hint: "front first", items: context.waiting, byPosition: false },
  );
}

const explainer = {
  watch: ["root", "order", "queue", "head", "node"],
  start: ({ values }: TreeInput): Context => ({ root: buildTree(values), current: null, waiting: [], order: [], used: [], checking: null }),
  args: ({ values }: TreeInput) => [buildTree(values)],
  finish: (returned: unknown, { values }: TreeInput): Locals => ({ root: buildTree(values), order: returned as number[] }),
  explain,
  draw,
};

export const levelOrderTraversal: TreeAlgorithm = {
  slug: "level-order-traversal",
  name: "Level-order traversal",
  summary:
    "Breadth-first search on a tree: visit the root, then every node one level down, then the next level, left to right. Nodes wait in a queue.",
  time: { best: "O(n)", worst: "O(n)" },
  fact: { label: "Keeps nodes in a", value: "Queue" },
  legend: [
    { tone: "current", label: "Being visited" },
    { tone: "waiting", label: "In the queue" },
    { tone: "visited", label: "Written down" },
  ],
  // The queue holds at most one level of the tree, which can be about half the nodes.
  variants: [{ id: "iterative", label: "Iterative", space: "O(n)", code: iterative, run: traced(iterative, explainer) }],
};
