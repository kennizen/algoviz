import type { CodeLine } from "@/engine/types";
import type { GraphFrame } from "./graph-frame";
import { buildTree, drawTree, type TreeAlgorithm, type TreeInput, type TreeNode } from "./tree";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** As CLRS gives it: walk down from the root, one step behind with parent, then hang the new node from parent. */
const iterative: CodeLine[] = [
  { text: "function insert(root, value) {" },
  { id: "startParent", text: "  let parent = null;" },
  { id: "startNode", text: "  let node = root;" },
  { text: "  // Go down until there is an empty place." },
  { id: "loop", text: "  while (node !== null) {" },
  { id: "same", text: "    if (value === node.value) return root;" },
  { id: "moveParent", text: "    parent = node;" },
  { id: "pickSide", text: "    if (value < node.value) {" },
  { id: "goLeft", text: "      node = node.left;" },
  { text: "    } else {" },
  { id: "goRight", text: "      node = node.right;" },
  { text: "    }" },
  { text: "  }" },
  { text: "  // node is null here, so it can hold the new node." },
  { id: "makeLeaf", text: "  node = { value: value, left: null, right: null };" },
  { id: "emptyTree", text: "  if (parent === null) return node;" },
  { id: "attachSide", text: "  if (value < parent.value) {" },
  { id: "attachLeft", text: "    parent.left = node;" },
  { text: "  } else {" },
  { id: "attachRight", text: "    parent.right = node;" },
  { text: "  }" },
  { id: "done", text: "  return root;" },
  { text: "}" },
];

/** Each call returns its subtree with the value in it, so the empty place a call reaches becomes the new node. */
const recursive: CodeLine[] = [
  { text: "function insert(node, value) {" },
  { id: "empty", text: "  if (node === null) {" },
  { id: "makeLeaf", text: "    return { value: value, left: null, right: null };" },
  { text: "  }" },
  { id: "lessCheck", text: "  if (value < node.value) {" },
  { id: "goLeft", text: "    node.left = insert(node.left, value);" },
  { text: "  }" },
  { id: "moreCheck", text: "  if (value > node.value) {" },
  { id: "goRight", text: "    node.right = insert(node.right, value);" },
  { text: "  }" },
  { id: "back", text: "  return node;" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope or not set yet. */
interface Locals {
  root?: TreeNode | null;
  value: number;
  node?: TreeNode | null;
  parent?: TreeNode | null;
  [name: string]: unknown;
}

interface Context {
  /** The page's own copy of the tree, which the new node is added to when the listing adds it. */
  root: TreeNode | null;
  value: number;
  /** The nodes walked through, by value, from the root down. */
  path: number[];
  current: number | null;
  /** Recursive only: the calls still open, by the value of their node. null is a call on an empty place. */
  calls: (number | null)[];
  /** The value once its node is in the tree, so it can be marked. */
  added: number | null;
  alreadyThere: boolean;
  comparisons: number;
}

/** Hangs a new node from the node holding parentValue in the page's copy of the tree. */
function attach(context: Context, parentValue: number | null) {
  const leaf: TreeNode = { value: context.value, left: null, right: null };
  context.added = context.value;
  if (parentValue === null) {
    context.root = leaf;
    return;
  }
  let at = context.root;
  while (at && at.value !== parentValue) at = parentValue < at.value ? at.left : at.right;
  if (!at) return;
  if (context.value < at.value) at.left = leaf;
  else at.right = leaf;
}

/**
 * A node's child, read from the page's copy of the tree. The listing's own tree is changed by the end of the run,
 * when the sentences are written, so it would already show the new node.
 */
function childOf(context: Context, value: number, side: "left" | "right"): number | null {
  let at = context.root;
  while (at && at.value !== value) at = value < at.value ? at.left : at.right;
  const child = at ? at[side] : null;
  return child ? child.value : null;
}

function explainIterative({ id, before }: Stopped<Locals>, context: Context): string {
  const { value, root = null, node = null, parent = null } = before;

  switch (id) {
    case "startParent":
      return `Insert ${value}. parent will stay one step behind, so the new node knows what to hang from.`;
    case "startNode":
      if (!root) return "Start at the root. The tree is empty.";
      context.current = root.value;
      context.path = [root.value];
      return `Start at the root, ${root.value}.`;
    case "loop":
      if (node) {
        context.current = node.value;
        return `There is a node here, holding ${node.value}.`;
      }
      context.current = null;
      return parent ? `This place is empty, so ${value} goes here, under ${parent.value}.` : "The tree is empty, so the new node will be the root.";
    case "same":
      context.comparisons++;
      if (value === node!.value) {
        context.alreadyThere = true;
        return `${value} is already in the tree, so there is nothing to add. Return the root as it is.`;
      }
      return `${node!.value} is not ${value}.`;
    case "moveParent":
      return `${node!.value} becomes the parent.`;
    case "pickSide":
      context.comparisons++;
      return value < node!.value ? `${value} is smaller than ${node!.value}, so it belongs on the left.` : `${value} is bigger than ${node!.value}, so it belongs on the right.`;
    case "goLeft":
    case "goRight": {
      const side = id === "goLeft" ? "left" : "right";
      const child = childOf(context, node!.value, side);
      context.current = child;
      if (child === null) return `Go ${side}. ${node!.value} has no ${side} child.`;
      context.path.push(child);
      return `Go ${side}, to ${child}.`;
    }
    case "makeLeaf":
      return `Make a new node holding ${value}, with no children.`;
    case "emptyTree":
      if (parent === null) {
        attach(context, null);
        return "There is no parent, so the tree was empty. The new node is the whole tree: return it.";
      }
      return `It hangs from ${parent.value}.`;
    case "attachSide":
      context.comparisons++;
      return value < parent!.value ? `${value} is smaller than ${parent!.value}, so it is the left child.` : `${value} is bigger than ${parent!.value}, so it is the right child.`;
    case "attachLeft":
    case "attachRight":
      attach(context, parent!.value);
      context.current = value;
      return `Hang ${value} as ${parent!.value}'s ${id === "attachLeft" ? "left" : "right"} child.`;
    case "done":
      return `Return the root. ${value} is in the tree, and every value is still smaller on the left and bigger on the right.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

/** Follows the calls the way a debugger's call stack does: a new node is a new call, an older one means calls returned. */
function followCalls(calls: (number | null)[], node: TreeNode | null | undefined) {
  if (node === undefined) return [];
  const key = node === null ? null : node.value;
  const at = calls.lastIndexOf(key);
  return at >= 0 ? calls.slice(0, at + 1) : [...calls, key];
}

function explainRecursive({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { value, node = null } = before;
  context.calls = followCalls(context.calls, after.node);
  const live = context.calls.filter((call): call is number => call !== null);
  context.path = live;
  context.current = live.length > 0 ? live[live.length - 1] : null;

  switch (id) {
    case "empty":
      if (node === null) {
        const parentValue = context.calls.length > 1 ? context.calls[context.calls.length - 2] : null;
        return parentValue === null ? "The tree is empty, so this is where the new node goes." : `Nothing is here: this empty place under ${parentValue} is where ${value} goes.`;
      }
      return context.calls.length <= 1 ? `Insert ${value}, starting at the root, ${node.value}.` : `Arrive at ${node.value}.`;
    case "makeLeaf": {
      // The caller hangs it in place when the call returns. It is drawn there now, so it never floats on its own.
      // By the next step that call has returned, so the last call still open is the parent's.
      const parentValue = context.calls.length > 0 ? context.calls[context.calls.length - 1] : null;
      attach(context, parentValue);
      context.current = value;
      return `Make a new node holding ${value} and return it.${parentValue === null ? "" : ` ${parentValue} keeps it as its child.`}`;
    }
    case "lessCheck":
      context.comparisons++;
      return value < node!.value ? `${value} is smaller than ${node!.value}, so it belongs on the left.` : `${value} is not smaller than ${node!.value}.`;
    case "goLeft":
    case "goRight": {
      const side = id === "goLeft" ? "left" : "right";
      const child = childOf(context, node!.value, side);
      return child !== null
        ? `Call insert on the ${side} child, ${child}. Whatever comes back becomes the ${side} child.`
        : `Call insert on the ${side} child, which is empty.`;
    }
    case "moreCheck":
      context.comparisons++;
      if (value > node!.value) return `${value} is bigger than ${node!.value}, so it belongs on the right.`;
      if (value === node!.value) {
        context.alreadyThere = true;
        return `${value} is not bigger either: it is already here, so nothing changes.`;
      }
      return `${value} is not bigger than ${node!.value}.`;
    case "back":
      return after.node === undefined
        ? `Return ${node!.value}, the root. ${context.alreadyThere ? `${value} was already in the tree.` : `${value} is in the tree.`}`
        : `Return ${node!.value}, so its parent keeps it as the same child.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(_after: Locals, context: Context): GraphFrame {
  const path: [number, number][] = [];
  for (let n = 1; n < context.path.length; n++) path.push([context.path[n - 1], context.path[n]]);
  const frame = drawTree(
    context.root,
    { current: context.current, waiting: [], order: context.path.filter((value) => value !== context.current), path, checking: null },
    { label: "", hint: "", items: [], byPosition: false },
  );
  return {
    ...frame,
    nodes: frame.nodes.map((node) => (node.id === context.added || (context.alreadyThere && node.id === context.value) ? { ...node, tone: "found" } : node)),
    waiting: undefined,
    strips: [
      { label: "Inserting", hint: context.alreadyThere ? "already in the tree" : context.added !== null ? "now in the tree" : "the new value", items: [context.value], tone: context.added !== null || context.alreadyThere ? "found" : "current", byPosition: false },
      { label: "Path", hint: "from the root", items: [...context.path], tone: "visited", byPosition: false },
    ],
    count: { value: context.comparisons, label: "compared" },
  };
}

const start = ({ values, insert = 0 }: TreeInput): Context => ({
  root: buildTree(values),
  value: insert,
  path: [],
  current: null,
  calls: [],
  added: null,
  alreadyThere: false,
  comparisons: 0,
});

const args = ({ values, insert = 0 }: TreeInput) => [buildTree(values), insert];
const finish = (_returned: unknown, { insert = 0 }: TreeInput): Locals => ({ value: insert });

export const binarySearchTree: TreeAlgorithm = {
  slug: "binary-search-tree",
  name: "Binary search tree insert",
  summary:
    "Every value on a node's left is smaller and every value on its right is bigger. To add a value, go left or right at each node until there is an empty place, and put it there.",
  // h is the tree's height: about log n when it is balanced, and n when it is one long chain.
  time: { best: "O(log n)", worst: "O(n)" },
  fact: { label: "Goes", value: "Left if smaller" },
  inserts: true,
  legend: [
    { tone: "current", label: "Here now" },
    { tone: "visited", label: "On the way down" },
    { tone: "found", label: "The new value" },
  ],
  variants: [
    {
      id: "iterative",
      label: "Iterative",
      space: "O(1)",
      code: iterative,
      run: traced(iterative, { watch: ["root", "value", "node", "parent"], start, args, finish, explain: explainIterative, draw }),
    },
    {
      id: "recursive",
      label: "Recursive",
      // One call for each level walked down.
      space: "O(h)",
      code: recursive,
      run: traced(recursive, { watch: ["value", "node"], start, args, finish, explain: explainRecursive, draw }),
    },
  ],
};
