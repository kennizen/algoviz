import { describe, expect, it } from "vitest";
import type { CodeLine } from "@/engine/types";
import { bPlusTree, bTree, buildBTree, depthOf, keysOf, type BNode, type BTree } from "../b-trees";
import { binarySearchTree } from "../binary-search-tree";
import { BUCKETS, hashTable, makeTable } from "../hash-table";
import { linkedList, makeList } from "../linked-list";
import { makeQueue, queue } from "../queue";
import { makeStack, stack } from "../stack";
import type { StructureAlgorithm } from "../structure";
import { buildTree, type TreeNode } from "../tree";
import { runListing, seededRandom } from "./test-helpers";

const random = seededRandom(20261224);
const int = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));
function distinct(count: number): number[] {
  const pool = new Set<number>();
  while (pool.size < count) pool.add(int(1, 99));
  return [...pool];
}

/** The listing for an operation and version, ready to call. */
function listing(structure: StructureAlgorithm, operation: string, variant = structure.operations.find((o) => o.id === operation)!.variants[0].id) {
  const code: CodeLine[] = structure.operations.find((o) => o.id === operation)!.variants.find((v) => v.id === variant)!.code;
  return runListing<unknown[], unknown>(code);
}
const versions = (structure: StructureAlgorithm, operation: string) => structure.operations.find((o) => o.id === operation)!.variants.map((v) => v.id);

describe("stack", () => {
  it("pushes on top, pops the top, and refuses when full or empty", () => {
    for (let n = 0; n < 30; n++) {
      const values = distinct(int(0, 8));
      const pushed = makeStack(values);
      const ok = listing(stack, "push")(pushed, 42);
      expect(ok).toBe(values.length < 8);
      if (ok) expect(pushed.items.slice(0, pushed.size)).toEqual([...values, 42]);
      const popped = makeStack(values);
      expect(listing(stack, "pop")(popped)).toBe(values.length ? values.at(-1) : null);
      expect(popped.size).toBe(Math.max(0, values.length - 1));
      expect(listing(stack, "peek")(makeStack(values))).toBe(values.length ? values.at(-1) : null);
    }
  });
});

describe("queue", () => {
  it("adds at the tail and takes from the head", () => {
    type Node = { value: number; next: Node | null };
    const order = (q: ReturnType<typeof makeQueue>) => {
      const out: number[] = [];
      for (let node = q.head as Node | null; node; node = node.next) out.push(node.value);
      return out;
    };
    for (let n = 0; n < 30; n++) {
      const values = distinct(int(0, 6));
      const added = makeQueue(values);
      listing(queue, "enqueue")(added, 42);
      expect(order(added)).toEqual([...values, 42]);
      expect(added.tail?.value).toBe(42);
      const taken = makeQueue(values);
      expect(listing(queue, "dequeue")(taken)).toBe(values.length ? values[0] : null);
      expect(order(taken)).toEqual(values.slice(1));
      expect(taken.tail?.value ?? null).toBe(values.length > 1 ? values[values.length - 1] : null);
      expect(listing(queue, "peek")(makeQueue(values))).toBe(values.length ? values[0] : null);
    }
  });
});

describe("linked list", () => {
  type Node = { value: number; next: Node | null };
  const values = (head: Node | null) => {
    const out: number[] = [];
    for (let node = head; node; node = node.next) out.push(node.value);
    return out;
  };

  it("inserts, deletes, searches and reverses, in both versions", () => {
    for (let n = 0; n < 30; n++) {
      const list = distinct(int(1, 6));
      const index = int(0, list.length + 1);
      const inserted = makeList(list);
      expect(listing(linkedList, "insert")(inserted, index, 42)).toBe(index <= list.length);
      expect(values(inserted.head)).toEqual(index <= list.length ? [...list.slice(0, index), 42, ...list.slice(index)] : list);
      const target = random() < 0.7 ? list[int(0, list.length - 1)] : 100;
      const deleted = makeList(list);
      expect(listing(linkedList, "delete")(deleted, target)).toBe(list.includes(target));
      expect(values(deleted.head)).toEqual(list.filter((value) => value !== target));
      const found = listing(linkedList, "search", "iterative")(makeList(list), target) as Node | null;
      expect(found?.value ?? null).toBe(list.includes(target) ? target : null);
      const foundAgain = listing(linkedList, "search", "recursive")(makeList(list).head, target) as Node | null;
      expect(foundAgain?.value ?? null).toBe(list.includes(target) ? target : null);
      const reversed = makeList(list);
      listing(linkedList, "reverse", "iterative")(reversed);
      expect(values(reversed.head)).toEqual([...list].reverse());
      expect(values(listing(linkedList, "reverse", "recursive")(makeList(list).head) as Node)).toEqual([...list].reverse());
    }
  });
});

describe("binary search tree", () => {
  const inorder = (node: TreeNode | null): number[] => (node ? [...inorder(node.left), node.value, ...inorder(node.right)] : []);
  const ordered = (node: TreeNode | null, low = -Infinity, high = Infinity): boolean =>
    !node || (node.value > low && node.value < high && ordered(node.left, low, node.value) && ordered(node.right, node.value, high));

  it("inserts, finds and deletes, keeping the tree in order, in both versions", () => {
    for (let n = 0; n < 40; n++) {
      const values = distinct(int(2, 10));
      const target = random() < 0.8 ? values[int(0, values.length - 1)] : 100;
      const sorted = [...values].sort((a, b) => a - b);
      for (const version of versions(binarySearchTree, "insert")) {
        const root = listing(binarySearchTree, "insert", version)(buildTree(values), 42) as TreeNode;
        expect(inorder(root)).toEqual([...new Set([...sorted, 42])].sort((a, b) => a - b));
      }
      for (const version of versions(binarySearchTree, "search")) {
        const found = listing(binarySearchTree, "search", version)(buildTree(values), target) as TreeNode | null;
        expect(found?.value ?? null).toBe(values.includes(target) ? target : null);
      }
      for (const version of versions(binarySearchTree, "delete")) {
        const root = listing(binarySearchTree, "delete", version)(buildTree(values), target) as TreeNode | null;
        expect(inorder(root)).toEqual(sorted.filter((value) => value !== target));
        expect(ordered(root)).toBe(true);
      }
    }
  });
});

describe("hash table", () => {
  type Node = { key: number; next: Node | null };
  const keys = (table: (Node | null)[]) => {
    const out: number[] = [];
    table.forEach((first, bucket) => {
      for (let node = first; node; node = node.next) {
        expect(node.key % BUCKETS).toBe(bucket);
        out.push(node.key);
      }
    });
    return out.sort((a, b) => a - b);
  };

  it("behaves like a set: insert once, find what is there, delete it", () => {
    for (let n = 0; n < 30; n++) {
      const values = distinct(int(0, 10));
      const key = random() < 0.5 && values.length ? values[int(0, values.length - 1)] : int(1, 99);
      const added = makeTable(values);
      expect(listing(hashTable, "insert")(added, key)).toBe(!values.includes(key));
      expect(keys(added)).toEqual([...new Set([...values, key])].sort((a, b) => a - b));
      expect((listing(hashTable, "search")(makeTable(values), key) as Node | null)?.key ?? null).toBe(values.includes(key) ? key : null);
      const removed = makeTable(values);
      expect(listing(hashTable, "delete")(removed, key)).toBe(values.includes(key));
      expect(keys(removed)).toEqual(values.filter((value) => value !== key).sort((a, b) => a - b));
    }
  });
});

describe.each([
  { structure: bTree, plus: false },
  { structure: bPlusTree, plus: true },
])("$structure.name", ({ structure, plus }) => {
  /** Every leaf at one depth, at most 3 keys a node, keys in order. */
  const balanced = (tree: BTree) => {
    const depths = new Set<number>();
    const walk = (node: BNode, depth: number) => {
      expect(node.n).toBeLessThanOrEqual(3);
      if (node.leaf) depths.add(depth);
      else for (let c = 0; c <= node.n; c++) walk(node.children[c], depth + 1);
    };
    walk(tree.root, 0);
    expect(depths.size).toBe(1);
  };

  it("inserts with the same splits as the textbook, and finds every key", () => {
    for (let n = 0; n < 40; n++) {
      const values = distinct(int(1, 10));
      const key = int(1, 99);
      if (values.includes(key)) continue;
      const tree = buildBTree(values, plus);
      listing(structure, "insert")(tree, key);
      balanced(tree);
      expect(keysOf(tree, plus)).toEqual([...values, key].sort((a, b) => a - b));
      // The same shape the page's own builder makes.
      expect(JSON.stringify(trim(tree.root))).toBe(JSON.stringify(trim(buildBTree([...values, key], plus).root)));
      expect(depthOf(tree.root)).toBe(depthOf(buildBTree([...values, key], plus).root));
      for (const version of versions(structure, "search")) {
        const search = listing(structure, "search", version);
        for (const target of [values[0], key, 100]) {
          const start = version === "recursive" ? buildBTree([...values, key], plus).root : buildBTree([...values, key], plus);
          const found = search(start, target) as BNode | null;
          expect(found !== null).toBe(target !== 100);
          if (found) expect(found.keys.slice(0, found.n)).toContain(target);
        }
      }
      if (plus) {
        const low = int(1, 60);
        const high = low + int(0, 40);
        const found = listing(structure, "range")(buildBTree(values, plus), low, high);
        expect(found).toEqual([...values].sort((a, b) => a - b).filter((value) => value >= low && value <= high));
      }
    }
  });
});

/** A node without the unused tail of its arrays, so two trees can be compared. */
function trim(node: BNode): unknown {
  return { keys: node.keys.slice(0, node.n), children: node.leaf ? [] : node.children.slice(0, node.n + 1).map(trim) };
}
