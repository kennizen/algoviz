import type { GraphFrame } from "./graph-frame";
import type { PageAlgorithm, Tone } from "./sort-frame";

/** Four levels fit across the stage: 1, 2, 4 and 8 nodes. */
export const MAX_TREE_DEPTH = 4;
export const MAX_TREE_NODES = 15;

/** The numbers, in the order they go into a binary search tree. */
export interface TreeInput {
  values: number[];
  /** The value to add, for algorithms that change the tree. */
  insert?: number;
}

/** A node as the listings see it. Values are unique, so a value names its node. */
export interface TreeNode {
  value: number;
  left: TreeNode | null;
  right: TreeNode | null;
}

/** Inserts each value in turn: smaller ones go left, bigger ones go right. Repeats are left out. */
export function buildTree(values: number[]): TreeNode | null {
  let root: TreeNode | null = null;
  for (const value of values) {
    const node: TreeNode = { value, left: null, right: null };
    if (!root) {
      root = node;
      continue;
    }
    let at = root;
    while (value !== at.value) {
      const side = value < at.value ? "left" : "right";
      const next = at[side];
      if (!next) {
        at[side] = node;
        break;
      }
      at = next;
    }
  }
  return root;
}

export function treeDepth(node: TreeNode | null): number {
  return node ? 1 + Math.max(treeDepth(node.left), treeDepth(node.right)) : 0;
}

/** Where each node sits, by value: each level splits its parent's width in two, so a tree never overlaps itself. */
function layout(root: TreeNode | null) {
  const places = new Map<number, { x: number; y: number }>();
  const edges: [number, number][] = [];
  const place = (node: TreeNode | null, depth: number, from: number, to: number, parent: number | null) => {
    if (!node) return;
    places.set(node.value, { x: (from + to) / 2, y: 8 + depth * 22 });
    if (parent !== null) edges.push([parent, node.value]);
    const middle = (from + to) / 2;
    place(node.left, depth + 1, from, middle, node.value);
    place(node.right, depth + 1, middle, to, node.value);
  };
  place(root, 0, 0, 100, null);
  return { places, edges };
}

/** What a traversal knows at one step, by value. */
export interface TreeView {
  current: number | null;
  /** Nodes waiting their turn: in the queue, or calls that have not finished. */
  waiting: number[];
  order: number[];
  /** Edges to light up, as [parent, child]: the path down to the current node, or the edges a queue has used. */
  path: [number, number][];
  /** The edge being followed right now, as [parent, child]. */
  checking: [number, number] | null;
}

export function drawTree(root: TreeNode | null, view: TreeView, waiting: GraphFrame["waiting"]): GraphFrame {
  const { places, edges } = layout(root);
  const waits = new Set(view.waiting);
  const done = new Set(view.order);
  const same = (a: [number, number] | null, b: [number, number]) => a !== null && a[0] === b[0] && a[1] === b[1];
  const tone = (value: number): Tone => {
    if (value === view.current) return "current";
    if (waits.has(value)) return "waiting";
    if (done.has(value)) return "visited";
    return "idle";
  };
  return {
    nodes: [...places].map(([value, { x, y }]) => ({ id: value, x, y, tone: tone(value) })),
    edges: edges.map(([from, to]) => ({
      from,
      to,
      tone: same(view.checking, [from, to]) ? "checking" : view.path.some((edge) => same(edge, [from, to])) ? "tree" : "idle",
    })),
    waiting,
    order: [...view.order],
  };
}

export type TreeAlgorithm = PageAlgorithm<TreeInput, GraphFrame> & {
  /** One more fact for the page's header, such as what holds the nodes waiting their turn. */
  fact: { label: string; value: string };
  /** True when the algorithm adds a value, so the page asks for one. */
  inserts?: boolean;
};
