import { describe, expect, it } from "vitest";
import { record } from "@/engine/record";
import { binarySearchTree } from "../binary-search-tree";
import { buildTree, MAX_TREE_DEPTH, treeDepth, type TreeInput, type TreeNode } from "../tree";
import { expectBareBones, expectFitsPanel, runListing, seededRandom } from "./test-helpers";

const random = seededRandom(20261229);

/** Trees that fit on the stage, with a value to add that still fits. Some values are already in the tree. */
const inputs: TreeInput[] = [
  { values: [50, 30, 70, 20, 40, 60, 80, 35, 65], insert: 45 },
  { values: [50, 30, 70], insert: 30 },
  { values: [2, 1], insert: 3 },
];
while (inputs.length < 40) {
  const values = [...new Set(Array.from({ length: 2 + Math.floor(random() * 9) }, () => 1 + Math.floor(random() * 99)))];
  const insert = random() < 0.2 ? values[0] : 1 + Math.floor(random() * 99);
  if (values.length >= 2 && treeDepth(buildTree([...values, insert])) <= MAX_TREE_DEPTH) inputs.push({ values, insert });
}

function inorder(node: TreeNode | null, out: number[] = []): number[] {
  if (!node) return out;
  inorder(node.left, out);
  out.push(node.value);
  inorder(node.right, out);
  return out;
}

/** The tree with the value added, as the page draws it: each node by value, under its parent. */
function shape(root: TreeNode | null): string {
  return root ? `(${shape(root.left)} ${root.value} ${shape(root.right)})` : "-";
}

describe.each(binarySearchTree.variants)("binary search tree insert, $id", (variant) => {
  it("ends with the value in its place, under the node the textbook puts it", () => {
    for (const input of inputs) {
      const last = record(variant, input).at(-1)!.state;
      const expected = buildTree([...input.values, input.insert!]);
      expect(last.nodes.map((node) => node.id).sort((a, b) => a - b)).toEqual(inorder(expected));
      const added = last.nodes.find((node) => node.id === input.insert)!;
      expect(added.tone).toBe("found");
      // The new node sits where buildTree puts it: same parent, same side.
      const parentEdge = last.edges.find((edge) => edge.to === input.insert);
      const expectedParent = (function find(node: TreeNode | null, parent: number | null): number | null {
        if (!node) return null;
        if (node.value === input.insert) return parent;
        return find(input.insert! < node.value ? node.left : node.right, node.value);
      })(expected, null);
      expect(parentEdge?.from ?? null).toBe(expectedParent);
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

  it("shows code that really inserts", () => {
    const shown = runListing<[TreeNode | null, number], TreeNode>(variant.code);
    for (const input of inputs) {
      expect(shape(shown(buildTree(input.values), input.insert!))).toBe(shape(buildTree([...input.values, input.insert!])));
    }
    expect(shape(shown(null, 5))).toBe("(- 5 -)");
  });
});

it("walks down one side at each node, lighting the path it took", () => {
  const steps = record(binarySearchTree.variants[0], inputs[0]);
  const last = steps.at(-1)!.state;
  // 45: bigger than 30's parent 50? No, smaller, so left to 30, then right to 40, then right to the empty place.
  expect(last.strips![1].items).toEqual([50, 30, 40]);
  expect(last.edges.filter((edge) => edge.tone === "tree").map((edge) => [edge.from, edge.to])).toEqual([[50, 30], [30, 40]]);
});

it("changes nothing when the value is already there", () => {
  for (const variant of binarySearchTree.variants) {
    const last = record(variant, { values: [50, 30, 70], insert: 30 }).at(-1)!.state;
    expect(last.nodes).toHaveLength(3);
    expect(last.strips![0].hint).toBe("already in the tree");
  }
});
