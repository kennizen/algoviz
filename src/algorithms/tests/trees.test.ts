import { describe, expect, it } from "vitest";
import { record } from "@/engine/record";
import { levelOrderTraversal } from "../level-order";
import { buildTree, MAX_TREE_DEPTH, treeDepth, type TreeInput, type TreeNode } from "../tree";
import { depthFirstTraversal } from "../tree-traversal";
import { expectBareBones, expectFitsPanel, runListing, seededRandom } from "./test-helpers";

const random = seededRandom(20261225);

/** Random sets of distinct values, kept to trees that fit on the stage. */
const inputs: TreeInput[] = [{ values: [2, 1] }, { values: [50, 30, 70, 20, 40, 60, 80, 35, 65] }];
while (inputs.length < 40) {
  const values = [...new Set(Array.from({ length: 2 + Math.floor(random() * 10) }, () => 1 + Math.floor(random() * 99)))];
  if (values.length >= 2 && treeDepth(buildTree(values)) <= MAX_TREE_DEPTH) inputs.push({ values });
}

/** Textbook versions to check the listings against. */
function walk(node: TreeNode | null, kind: string, out: number[] = []): number[] {
  if (!node) return out;
  if (kind === "preorder") out.push(node.value);
  walk(node.left, kind, out);
  if (kind === "inorder") out.push(node.value);
  walk(node.right, kind, out);
  if (kind === "postorder") out.push(node.value);
  return out;
}

function levels(root: TreeNode | null) {
  const out: number[] = [];
  const queue = root ? [root] : [];
  while (queue.length > 0) {
    const node = queue.shift()!;
    out.push(node.value);
    if (node.left) queue.push(node.left);
    if (node.right) queue.push(node.right);
  }
  return out;
}

const expected = (slug: string, kind: string, input: TreeInput) =>
  slug === levelOrderTraversal.slug ? levels(buildTree(input.values)) : walk(buildTree(input.values), kind);

/** The traversals. Binary search tree insert changes the tree, and has its own tests. */
const traversals = [depthFirstTraversal, levelOrderTraversal];
const all = traversals.flatMap((tree) => tree.variants.map((variant) => ({ name: `${tree.name}, ${variant.id}`, tree, variant })));

describe.each(all)("$name", ({ tree, variant }) => {
  it("visits every node once, in the textbook order", () => {
    for (const input of inputs) {
      const last = record(variant, input).at(-1)!.state;
      expect(last.order).toEqual(expected(tree.slug, variant.id, input));
      expect(last.nodes.every((node) => node.tone === "visited")).toBe(true);
      expect(last.waiting!.items).toEqual([]);
    }
  });

  it("only points at lines that exist in the listing", () => {
    const ids = new Set(variant.code.map((line) => line.id).filter(Boolean));
    for (const input of inputs) for (const step of record(variant, input)) expect(ids).toContain(step.line);
  });

  it("shows code with no built-in helpers, so it carries to any language", () => {
    expectBareBones(variant.code);
    expectFitsPanel(variant.code);
  });

  it("shows code that really traverses", () => {
    const shown = runListing<[TreeNode | null], number[]>(variant.code);
    for (const input of inputs) expect(shown(buildTree(input.values))).toEqual(expected(tree.slug, variant.id, input));
  });
});

it("inorder on a binary search tree gives the values sorted", () => {
  for (const input of inputs) {
    const last = record(depthFirstTraversal.variants[1], input).at(-1)!.state;
    expect(last.order).toEqual([...input.values].sort((a, b) => a - b));
  }
});

it("depth-first traversal steps through every line that runs, like a debugger", () => {
  const lines = (n: number) => record(depthFirstTraversal.variants[n], { values: [2, 1] }).map((s) => s.line);
  // 2 is the root and 1 is its left child.
  expect(lines(0)).toEqual(["makeOrder", "first", "empty", "take", "goLeft", "empty", "take", "goLeft", "empty", "goRight", "empty", "goRight", "empty", "done"]);
  expect(lines(1)).toEqual(["makeOrder", "first", "empty", "goLeft", "empty", "goLeft", "empty", "take", "goRight", "empty", "take", "goRight", "empty", "done"]);
});

it("depth-first traversal shows the calls still open on the way down", () => {
  const steps = record(depthFirstTraversal.variants[1], { values: [50, 30, 20] });
  const deepest = steps.find((s) => s.line === "goLeft" && s.state.waiting!.items.length === 3)!.state;
  expect(deepest.waiting!.items).toEqual([50, 30, 20]);
  expect(deepest.nodes.find((node) => node.id === 20)!.tone).toBe("current");
  expect(deepest.edges.filter((edge) => edge.tone === "tree")).toHaveLength(2);
});

it("level order takes one level at a time", () => {
  const lines = record(levelOrderTraversal.variants[0], { values: [2, 1, 3] }).map((s) => s.line);
  expect(lines).toEqual([
    "makeOrder", "emptyTree", "makeQueue", "startHead", "queueRoot",
    "loop", "dequeue", "moveHead", "take", "queueLeft", "addLeft", "queueRight", "addRight",
    "loop", "dequeue", "moveHead", "take", "queueLeft", "queueRight",
    "loop", "dequeue", "moveHead", "take", "queueLeft", "queueRight",
    "loop", "done",
  ]);
});
