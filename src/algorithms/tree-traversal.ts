import type { CodeLine } from "@/engine/types";
import type { GraphFrame } from "./graph-frame";
import { buildTree, drawTree, type TreeAlgorithm, type TreeInput, type TreeNode } from "./tree";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

type Kind = "preorder" | "inorder" | "postorder";

const take: CodeLine = { id: "take", text: "  order[order.length] = node.value;" };
const goLeft: CodeLine = { id: "goLeft", text: "  visit(node.left, order);" };
const goRight: CodeLine = { id: "goRight", text: "  visit(node.right, order);" };

/** The three orders differ only in when a node is written down: before, between or after its two subtrees. */
const bodies: Record<Kind, { comment: string; lines: CodeLine[] }> = {
  preorder: { comment: "// The node first, then its left side, then its right.", lines: [take, goLeft, goRight] },
  inorder: { comment: "// Its left side, then the node, then its right.", lines: [goLeft, take, goRight] },
  postorder: { comment: "// Its left side, then its right, then the node.", lines: [goLeft, goRight, take] },
};

function listing(kind: Kind): CodeLine[] {
  return [
    { text: `function ${kind}(root) {` },
    { id: "makeOrder", text: "  const order = [];" },
    { id: "first", text: "  visit(root, order);" },
    { id: "done", text: "  return order;" },
    { text: "}" },
    { text: "" },
    { text: bodies[kind].comment },
    { text: "function visit(node, order) {" },
    { id: "empty", text: "  if (node === null) return;" },
    ...bodies[kind].lines,
    { text: "}" },
  ];
}

/** The listing's variables, as the tracer reads them. node is out of scope outside visit. */
interface Locals {
  root: TreeNode | null;
  node?: TreeNode | null;
  order?: number[];
  [name: string]: unknown;
}

interface Context {
  root: TreeNode | null;
  kind: Kind;
  /** The calls of visit that have not finished, outermost first. Empty sides are calls too, with null. */
  calls: (TreeNode | null)[];
  order: number[];
}

const when: Record<Kind, string> = {
  preorder: "before either of its sides",
  inorder: "after its left side and before its right",
  postorder: "after both of its sides",
};

/** Follows the calls the way a debugger's call stack does: a new node is a new call, an older one means calls returned. */
function followCalls(calls: (TreeNode | null)[], node: TreeNode | null | undefined) {
  if (node === undefined) return [];
  const at = calls.lastIndexOf(node);
  return at >= 0 ? calls.slice(0, at + 1) : [...calls, node];
}

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { root, node = null, order = [] } = before;
  context.calls = followCalls(context.calls, after.node);
  if (after.order) context.order = after.order;

  switch (id) {
    case "makeOrder":
      return "Make an empty list for the order the nodes are visited in.";
    case "first":
      return `Start at the root, ${root!.value}.`;
    case "empty":
      return node === null ? "Nothing is here, so go back." : `Arrive at ${node.value}.`;
    case "take":
      return `Write down ${node!.value}, ${when[context.kind]}.`;
    case "goLeft":
      return node!.left ? `Go down the left side, to ${node!.left.value}.` : `Go down the left side. ${node!.value} has no left child.`;
    case "goRight":
      return node!.right ? `Go down the right side, to ${node!.right.value}.` : `Go down the right side. ${node!.value} has no right child.`;
    case "done": {
      const sorted = context.kind === "inorder" ? " In a binary search tree, inorder gives every value in sorted order." : "";
      return `Return the order: ${order.join(", ")}.${sorted}`;
    }

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(_after: Locals, context: Context): GraphFrame {
  const live = context.calls.filter((call): call is TreeNode => call !== null);
  const values = live.map((call) => call.value);
  const path: [number, number][] = [];
  for (let n = 1; n < values.length; n++) path.push([values[n - 1], values[n]]);
  return drawTree(
    context.root,
    { current: values.at(-1) ?? null, waiting: values.slice(0, -1), order: context.order, path, checking: null },
    { label: "Call stack", hint: "outermost first", items: values, byPosition: false },
  );
}

const explainer = (kind: Kind) => ({
  watch: ["root", "node", "order"],
  start: ({ values }: TreeInput): Context => ({ root: buildTree(values), kind, calls: [], order: [] }),
  args: ({ values }: TreeInput) => [buildTree(values)],
  finish: (returned: unknown, { values }: TreeInput): Locals => ({ root: buildTree(values), order: returned as number[] }),
  explain,
  draw,
});

const variant = (kind: Kind, label: string) => {
  const code = listing(kind);
  // The call stack is as deep as the tree is tall.
  return { id: kind, label, space: "O(h)", code, run: traced(code, explainer(kind)) };
};

export const depthFirstTraversal: TreeAlgorithm = {
  slug: "depth-first-traversal",
  name: "Depth-first traversal",
  summary:
    "Go all the way down one side of the tree before the other. Preorder, inorder and postorder differ only in when each node is written down.",
  time: { best: "O(n)", worst: "O(n)" },
  fact: { label: "Keeps nodes in a", value: "Call stack" },
  pageVariant: "inorder",
  legend: [
    { tone: "current", label: "Being visited" },
    { tone: "waiting", label: "On the call stack" },
    { tone: "visited", label: "Written down" },
  ],
  variants: [variant("preorder", "Preorder"), variant("inorder", "Inorder"), variant("postorder", "Postorder")],
};
