import { identity } from "@/engine/trace";
import type { CodeLine } from "@/engine/types";
import { emptyScene, pointers, strip, type Scene, type SceneBox, type StructureFrame } from "./scene";
import type { Tone } from "./sort-frame";
import { missingValue, presentValue, randomDistinct, randomInt, structure, type StructureInput } from "./structure";
import { traced, type Stopped } from "./traced";

/** A node holds at most this many keys. A full node splits before anything goes into it. */
export const MAX_KEYS = 3;
/** The most keys the tree starts with, so it fits across the stage. */
export const MAX_START = 10;

/** A node as the listings see it. n is how many of keys are in use, and a node that is not a leaf has n + 1 children. */
export interface BNode {
  n: number;
  keys: number[];
  children: BNode[];
  leaf: boolean;
  /** B+ tree leaves only: the next leaf to the right. */
  next?: BNode | null;
}

export interface BTree {
  root: BNode;
}

// The trees the page starts from are built by inserting each key in turn, the same way the listings do.

function makeNode(leaf: boolean, plus: boolean): BNode {
  return plus ? { n: 0, keys: [], children: [], leaf, next: null } : { n: 0, keys: [], children: [], leaf };
}

function split(parent: BNode, i: number, plus: boolean) {
  const full = parent.children[i];
  const right = makeNode(full.leaf, plus);
  if (plus && full.leaf) {
    right.keys = [full.keys[1], full.keys[2]];
    right.n = 2;
    right.next = full.next;
    full.next = right;
  } else {
    right.keys = [full.keys[2]];
    right.children = full.leaf ? [] : [full.children[2], full.children[3]];
    right.n = 1;
  }
  const up = full.keys[1];
  full.n = 1;
  full.keys = [full.keys[0]];
  if (!full.leaf) full.children = [full.children[0], full.children[1]];
  parent.keys.splice(i, 0, up);
  parent.children.splice(i + 1, 0, right);
  parent.n++;
}

/** Inserts with the same splits as the listings. In a B+ tree, a key equal to a guide key goes right. */
export function insertKey(tree: BTree, key: number, plus: boolean) {
  if (tree.root.n === MAX_KEYS) {
    const top = makeNode(false, plus);
    top.children = [tree.root];
    tree.root = top;
    split(top, 0, plus);
  }
  let node = tree.root;
  const goesRight = (a: number, b: number) => (plus ? a >= b : a > b);
  while (!node.leaf) {
    let i = 0;
    while (i < node.n && goesRight(key, node.keys[i])) i++;
    if (node.children[i].n === MAX_KEYS) {
      split(node, i, plus);
      if (goesRight(key, node.keys[i])) i++;
    }
    node = node.children[i];
  }
  let i = node.n - 1;
  while (i >= 0 && key < node.keys[i]) i--;
  node.keys.splice(i + 1, 0, key);
  node.n++;
}

export function buildBTree(keys: number[], plus: boolean): BTree {
  const tree: BTree = { root: makeNode(true, plus) };
  for (const key of keys) insertKey(tree, key, plus);
  return tree;
}

/** Every key in the tree, in order. A B+ tree's keys are the ones in its leaves. */
export function keysOf(tree: BTree, plus: boolean): number[] {
  const out: number[] = [];
  const walk = (node: BNode) => {
    for (let i = 0; i <= node.n; i++) {
      if (!node.leaf) walk(node.children[i]);
      if (i < node.n && (node.leaf || !plus)) out.push(node.keys[i]);
    }
  };
  walk(tree.root);
  return out;
}

export function depthOf(node: BNode): number {
  return node.leaf ? 1 : 1 + depthOf(node.children[0]);
}

// Every line that runs needs an id, so the page can highlight it.

const searchIterative: CodeLine[] = [
  { text: "function search(tree, key) {" },
  { id: "start", text: "  let node = tree.root;" },
  { id: "loop", text: "  while (node !== null) {" },
  { id: "startI", text: "    let i = 0;" },
  { id: "scan", text: "    while (i < node.n && key > node.keys[i]) {" },
  { id: "nextKey", text: "      i = i + 1;" },
  { text: "    }" },
  { id: "check", text: "    if (i < node.n && key === node.keys[i]) return node;" },
  { text: "    // Not here: go down between the keys, if we can." },
  { id: "isLeaf", text: "    if (node.leaf) {" },
  { id: "stop", text: "      node = null;" },
  { text: "    } else {" },
  { id: "down", text: "      node = node.children[i];" },
  { text: "    }" },
  { text: "  }" },
  { id: "missing", text: "  return null;" },
  { text: "}" },
];

const searchRecursive: CodeLine[] = [
  { text: "function search(node, key) {" },
  { id: "startI", text: "  let i = 0;" },
  { id: "scan", text: "  while (i < node.n && key > node.keys[i]) {" },
  { id: "nextKey", text: "    i = i + 1;" },
  { text: "  }" },
  { id: "check", text: "  if (i < node.n && key === node.keys[i]) return node;" },
  { id: "isLeaf", text: "  if (node.leaf) return null;" },
  { text: "  // Search the child between the keys around it." },
  { id: "down", text: "  return search(node.children[i], key);" },
  { text: "}" },
];

const bInsert: CodeLine[] = [
  { text: "function insert(tree, key) {" },
  { id: "rootFull", text: "  if (tree.root.n === 3) {" },
  { text: "    // A full root splits, and the tree grows a level." },
  { id: "makeTop", text: "    let top = makeNode(false);" },
  { id: "adopt", text: "    top.children[0] = tree.root;" },
  { id: "newRoot", text: "    tree.root = top;" },
  { id: "splitRoot", text: "    splitChild(top, 0);" },
  { text: "  }" },
  { id: "start", text: "  let node = tree.root;" },
  { id: "descend", text: "  while (!node.leaf) {" },
  { id: "startI", text: "    let i = node.n - 1;" },
  { id: "scan", text: "    while (i >= 0 && key < node.keys[i]) {" },
  { id: "prevKey", text: "      i = i - 1;" },
  { text: "    }" },
  { id: "pick", text: "    i = i + 1;" },
  { text: "    // Split a full child before going into it." },
  { id: "childFull", text: "    if (node.children[i].n === 3) {" },
  { id: "split", text: "      splitChild(node, i);" },
  { id: "side", text: "      if (key > node.keys[i]) i = i + 1;" },
  { text: "    }" },
  { id: "down", text: "    node = node.children[i];" },
  { text: "  }" },
  { text: "  // A leaf with room: shift bigger keys right." },
  { id: "leafI", text: "  let i = node.n - 1;" },
  { id: "shift", text: "  while (i >= 0 && key < node.keys[i]) {" },
  { id: "move", text: "    node.keys[i + 1] = node.keys[i];" },
  { id: "leafPrev", text: "    i = i - 1;" },
  { text: "  }" },
  { id: "place", text: "  node.keys[i + 1] = key;" },
  { id: "grow", text: "  node.n = node.n + 1;" },
  { text: "}" },
  { text: "" },
  { text: "function splitChild(parent, i) {" },
  { id: "full", text: "  let full = parent.children[i];" },
  { text: "  // full has 3 keys. The middle one moves up." },
  { id: "makeRight", text: "  let right = makeNode(full.leaf);" },
  { id: "rightKey", text: "  right.keys[0] = full.keys[2];" },
  { id: "rightN", text: "  right.n = 1;" },
  { id: "inner", text: "  if (!full.leaf) {" },
  { id: "child0", text: "    right.children[0] = full.children[2];" },
  { id: "child1", text: "    right.children[1] = full.children[3];" },
  { text: "  }" },
  { id: "shrink", text: "  full.n = 1;" },
  { text: "  // Make room in parent for the middle key." },
  { id: "room", text: "  for (let j = parent.n; j > i; j--) {" },
  { id: "moveKey", text: "    parent.keys[j] = parent.keys[j - 1];" },
  { id: "moveChild", text: "    parent.children[j + 1] = parent.children[j];" },
  { text: "  }" },
  { id: "lift", text: "  parent.keys[i] = full.keys[1];" },
  { id: "hang", text: "  parent.children[i + 1] = right;" },
  { id: "count", text: "  parent.n = parent.n + 1;" },
  { text: "}" },
  { text: "" },
  { text: "function makeNode(leaf) {" },
  { id: "make", text: "  return { n: 0, keys: [], children: [], leaf: leaf };" },
  { text: "}" },
];

const plusSearch: CodeLine[] = [
  { text: "function search(tree, key) {" },
  { id: "start", text: "  let node = tree.root;" },
  { text: "  // Keys inside the tree only guide the way down." },
  { id: "descend", text: "  while (!node.leaf) {" },
  { id: "startI", text: "    let i = 0;" },
  { id: "scan", text: "    while (i < node.n && key >= node.keys[i]) {" },
  { id: "nextKey", text: "      i = i + 1;" },
  { text: "    }" },
  { id: "down", text: "    node = node.children[i];" },
  { text: "  }" },
  { text: "  // Every key is in a leaf." },
  { id: "leafLoop", text: "  for (let i = 0; i < node.n; i++) {" },
  { id: "check", text: "    if (node.keys[i] === key) return node;" },
  { text: "  }" },
  { id: "missing", text: "  return null;" },
  { text: "}" },
];

const plusInsert: CodeLine[] = [
  { text: "function insert(tree, key) {" },
  { id: "rootFull", text: "  if (tree.root.n === 3) {" },
  { id: "makeTop", text: "    let top = makeNode(false);" },
  { id: "adopt", text: "    top.children[0] = tree.root;" },
  { id: "newRoot", text: "    tree.root = top;" },
  { id: "splitRoot", text: "    splitChild(top, 0);" },
  { text: "  }" },
  { id: "start", text: "  let node = tree.root;" },
  { id: "descend", text: "  while (!node.leaf) {" },
  { id: "startI", text: "    let i = 0;" },
  { id: "scan", text: "    while (i < node.n && key >= node.keys[i]) {" },
  { id: "nextKey", text: "      i = i + 1;" },
  { text: "    }" },
  { id: "childFull", text: "    if (node.children[i].n === 3) {" },
  { id: "split", text: "      splitChild(node, i);" },
  { id: "side", text: "      if (key >= node.keys[i]) i = i + 1;" },
  { text: "    }" },
  { id: "down", text: "    node = node.children[i];" },
  { text: "  }" },
  { id: "leafI", text: "  let i = node.n - 1;" },
  { id: "shift", text: "  while (i >= 0 && key < node.keys[i]) {" },
  { id: "move", text: "    node.keys[i + 1] = node.keys[i];" },
  { id: "leafPrev", text: "    i = i - 1;" },
  { text: "  }" },
  { id: "place", text: "  node.keys[i + 1] = key;" },
  { id: "grow", text: "  node.n = node.n + 1;" },
  { text: "}" },
  { text: "" },
  { text: "function splitChild(parent, i) {" },
  { id: "full", text: "  let full = parent.children[i];" },
  { id: "makeRight", text: "  let right = makeNode(full.leaf);" },
  { id: "isLeaf", text: "  if (full.leaf) {" },
  { text: "    // A leaf keeps every key: the middle is copied up." },
  { id: "copy1", text: "    right.keys[0] = full.keys[1];" },
  { id: "copy2", text: "    right.keys[1] = full.keys[2];" },
  { id: "rightTwo", text: "    right.n = 2;" },
  { id: "linkNext", text: "    right.next = full.next;" },
  { id: "linkRight", text: "    full.next = right;" },
  { text: "  } else {" },
  { text: "    // Inside the tree, the middle key moves up." },
  { id: "innerKey", text: "    right.keys[0] = full.keys[2];" },
  { id: "child0", text: "    right.children[0] = full.children[2];" },
  { id: "child1", text: "    right.children[1] = full.children[3];" },
  { id: "rightOne", text: "    right.n = 1;" },
  { text: "  }" },
  { id: "shrink", text: "  full.n = 1;" },
  { id: "room", text: "  for (let j = parent.n; j > i; j--) {" },
  { id: "moveKey", text: "    parent.keys[j] = parent.keys[j - 1];" },
  { id: "moveChild", text: "    parent.children[j + 1] = parent.children[j];" },
  { text: "  }" },
  { id: "lift", text: "  parent.keys[i] = full.keys[1];" },
  { id: "hang", text: "  parent.children[i + 1] = right;" },
  { id: "count", text: "  parent.n = parent.n + 1;" },
  { text: "}" },
  { text: "" },
  { text: "function makeNode(leaf) {" },
  { id: "make", text: "  let node = { n: 0, keys: [], children: [] };" },
  { id: "setLeaf", text: "  node.leaf = leaf;" },
  { id: "setNext", text: "  node.next = null;" },
  { id: "made", text: "  return node;" },
  { text: "}" },
];

const plusRange: CodeLine[] = [
  { text: "function range(tree, low, high) {" },
  { id: "start", text: "  let node = tree.root;" },
  { text: "  // Go down to the leaf where low would be." },
  { id: "descend", text: "  while (!node.leaf) {" },
  { id: "startI", text: "    let i = 0;" },
  { id: "scan", text: "    while (i < node.n && low >= node.keys[i]) {" },
  { id: "nextKey", text: "      i = i + 1;" },
  { text: "    }" },
  { id: "down", text: "    node = node.children[i];" },
  { text: "  }" },
  { id: "startFound", text: "  let found = [];" },
  { id: "startCount", text: "  let count = 0;" },
  { text: "  // Walk right along the leaves until past high." },
  { id: "walk", text: "  while (node !== null) {" },
  { id: "keyLoop", text: "    for (let i = 0; i < node.n; i++) {" },
  { id: "past", text: "      if (node.keys[i] > high) return found;" },
  { id: "inRange", text: "      if (node.keys[i] >= low) {" },
  { id: "take", text: "        found[count] = node.keys[i];" },
  { id: "more", text: "        count = count + 1;" },
  { text: "      }" },
  { text: "    }" },
  { id: "nextLeaf", text: "    node = node.next;" },
  { text: "  }" },
  { id: "end", text: "  return found;" },
  { text: "}" },
];

interface Locals {
  tree?: BTree;
  key?: number;
  low?: number;
  high?: number;
  node?: BNode | null;
  top?: BNode;
  parent?: BNode;
  full?: BNode;
  right?: BNode;
  i?: number;
  j?: number;
  found?: number[];
  count?: number;
  $args?: [BTree | BNode, number, number?];
  $returned?: unknown;
  [name: string]: unknown;
}

interface Context {
  /** Nodes to mark as a whole, by identity. */
  nodes: Map<number, Tone>;
  /** One key cell to mark, as [node identity, index]. */
  cell: [number, number, Tone] | null;
  result: string | null;
  compared: number;
  /** Range: the keys found so far. */
  found: number[];
  /**
   * Nodes whose keys are being shifted right before their count goes up, by identity.
   * They show one more slot, so no key drops out of the picture while it moves.
   */
  widen: Set<number>;
  /** The node a split took the middle key from. It shows that key, moving up, until the key lands in the parent. */
  lifting: number | null;
  /** The pointers from the step before, kept while makeNode runs, so the caller's pointers do not blink out. */
  held: Partial<Pick<Locals, "node" | "parent" | "full" | "right" | "top">>;
}

const idOf = (node: BNode) => identity(node);
const keysText = (node: BNode) => (node.n === 0 ? "no keys" : node.keys.slice(0, node.n).join(", "));

/** The node and key in play, for the lines that scan a node's keys from the left. */
function scanSentence(node: BNode, i: number, key: number, context: Context, equalGoesRight: boolean): string {
  context.nodes.set(idOf(node), "active");
  if (i < node.n) {
    context.compared++;
    context.cell = [idOf(node), i, "compare"];
    const right = equalGoesRight ? key >= node.keys[i] : key > node.keys[i];
    if (right) return `${key} is ${equalGoesRight && key === node.keys[i] ? "equal to" : "bigger than"} ${node.keys[i]}, so look further right.`;
    return `${key} is ${key === node.keys[i] ? "equal to" : "smaller than"} ${node.keys[i]}. Stop at key ${i}.`;
  }
  context.cell = null;
  return node.n === 0 ? "This node has no keys." : `${key} is past every key here. i is ${i}, after the last one.`;
}

function explainSearch({ id, before, after }: Stopped<Locals>, context: Context): string {
  const key = before.key!;
  const node = before.node!;
  const i = before.i ?? 0;
  switch (id) {
    case "start":
      context.nodes = new Map([[idOf(after.node!), "active"]]);
      return `Look for ${key}. Start at the root, holding ${keysText(after.node!)}.`;
    case "loop":
      if (!node) return "node is null: there is nowhere left to look.";
      return `Look in the node holding ${keysText(node)}.`;
    case "startI":
      return "i starts at the first key.";
    case "scan":
      return scanSentence(node, i, key, context, false);
    case "nextKey":
      return `i is now ${i + 1}.`;
    case "check":
      if (i < node.n && key === node.keys[i]) {
        context.cell = [idOf(node), i, "found"];
        context.result = `node ${keysText(node)}`;
        return `Key ${i} is ${key}. Return this node.`;
      }
      return i < node.n ? `${node.keys[i]} is not ${key}.` : `There is no key ${i}, so ${key} is not in this node.`;
    case "isLeaf":
      context.cell = null;
      if (node.leaf) return "This node is a leaf: there is nothing below it.";
      return `It is not a leaf. Child ${i} holds the keys ${i === 0 ? `smaller than ${node.keys[0]}` : i === node.n ? `bigger than ${node.keys[node.n - 1]}` : `between ${node.keys[i - 1]} and ${node.keys[i]}`}.`;
    case "stop":
      context.nodes.set(idOf(node), "ruledOut");
      return "node becomes null, which ends the walk.";
    case "down": {
      context.nodes.set(idOf(node), "ruledOut");
      const child = node.children[i];
      context.nodes.set(idOf(child), "active");
      return `Go down to child ${i}, holding ${keysText(child)}.`;
    }
    case "missing":
      context.result = "null";
      return `Return null: ${key} is not in the tree. Only one node on each level was looked at.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainSearchRecursive(stop: Stopped<Locals>, context: Context): string {
  const { id, before } = stop;
  const node = before.node!;
  const key = before.key!;
  if (id === "startI") {
    context.nodes.set(idOf(node), "active");
    return node === (before.$args![0] as BNode) ? `Look for ${key}, starting at the root, holding ${keysText(node)}.` : `A call on the node holding ${keysText(node)}.`;
  }
  if (id === "isLeaf") {
    context.cell = null;
    if (node.leaf) {
      context.result = "null";
      return `This node is a leaf, so ${key} is not in the tree. Return null, back up through every call.`;
    }
    return "It is not a leaf, so search the child between the keys.";
  }
  if (id === "down") {
    context.nodes.set(idOf(node), "ruledOut");
    return `Call search on child ${before.i ?? 0}, holding ${keysText(node.children[before.i ?? 0])}, and return what it finds.`;
  }
  if (id === "check" && (before.i ?? 0) < node.n && key === node.keys[before.i ?? 0]) {
    context.cell = [idOf(node), before.i!, "found"];
    context.result = `node ${keysText(node)}`;
    return `Key ${before.i} is ${key}. Return this node, back up through every call.`;
  }
  return explainSearch(stop, context);
}

/** Sentences for splitChild and makeNode, which both insert listings share, line for line or nearly. */
function explainSplit(id: string, before: Locals, after: Locals, context: Context, plus: boolean): string | null {
  const parent = before.parent!;
  const full = before.full!;
  const i = before.i ?? 0;
  switch (id) {
    case "full":
      context.nodes.set(idOf(after.full!), "pivot");
      return `Split child ${i}, holding ${keysText(after.full!)}.`;
    case "makeRight":
      return `Make a new node for the right half.`;
    case "make":
    case "setLeaf":
    case "setNext":
    case "made":
      return id === "make"
        ? `Make an empty node, ${before.leaf ? "a leaf" : "not a leaf"}.`
        : id === "setLeaf"
          ? `It is ${before.leaf ? "a leaf" : "not a leaf"}.`
          : id === "setNext"
            ? "It has no next leaf yet."
            : "Return the new node.";
    case "rightKey":
    case "innerKey":
      return `The biggest key, ${full.keys[2]}, goes to the right half.`;
    case "rightN":
    case "rightOne":
      return "The right half holds 1 key.";
    case "inner":
      return full.leaf ? "full is a leaf, so it has no children to share." : "full has children, so the right half takes the last two.";
    case "isLeaf":
      return full.leaf ? "full is a leaf. Leaves hold the data, so no key may leave them." : "full is inside the tree.";
    case "copy1":
      return `${full.keys[1]}, the middle key, goes to the right half. A copy will also go up, to guide the way.`;
    case "copy2":
      return `${full.keys[2]} goes to the right half too.`;
    case "rightTwo":
      return "The right half holds 2 keys.";
    case "linkNext":
      return full.next ? `The new leaf points on to the leaf after, holding ${keysText(full.next)}.` : "The new leaf is the last leaf, so it points at nothing.";
    case "linkRight":
      return "The old leaf now points at the new one, so the leaves still run in order.";
    case "child0":
    case "child1":
      return `The right half takes child ${id === "child0" ? 2 : 3}.`;
    case "shrink":
      context.nodes.set(idOf(full), "active");
      return `full keeps only ${full.keys[0]}.`;
    case "room": {
      const j = after.j ?? before.j;
      if (j !== undefined && j > i) return `Shift parent's key ${j - 1} right, to make room at ${i}.`;
      return `There is room at key ${i} of parent.`;
    }
    case "moveKey":
      return `Move ${parent.keys[before.j! - 1]} one place right.`;
    case "moveChild":
      return "Move the child after it one place right too.";
    case "lift":
      context.cell = [idOf(parent), i, "current"];
      return plus && full.leaf
        ? `Copy ${full.keys[1]} up into parent. Keys at least ${full.keys[1]} are on the right.`
        : `Move the middle key, ${full.keys[1]}, up into parent.`;
    case "hang":
      return "Hang the right half as the child after it.";
    case "count":
      context.nodes.delete(idOf(full));
      return `parent now holds ${parent.n + 1} keys. The split is done, and no node is too full.`;
    default:
      return null;
  }
}

/** Notes which node is mid-shift, and which one a middle key is leaving, so the picture keeps every key in view. */
function trackShifts(id: string, before: Locals, context: Context, plus: boolean) {
  switch (id) {
    // The parent makes room for the middle key, then counts it.
    case "room":
      context.widen.add(idOf(before.parent!));
      break;
    case "count":
      context.widen.delete(idOf(before.parent!));
      break;
    // The leaf makes room for the new key, then counts it.
    case "leafI":
      context.widen.add(idOf(before.node!));
      break;
    case "grow":
      context.widen.delete(idOf(before.node!));
      break;
    // In a B-tree, and inside a B+ tree, the middle key leaves full. A B+ leaf keeps a copy in right instead.
    case "shrink":
      if (!plus || !before.full!.leaf) context.lifting = idOf(before.full!);
      break;
    case "lift":
      context.lifting = null;
      break;
  }
}

function explainInsert(plus: boolean) {
  return ({ id, before, after }: Stopped<Locals>, context: Context): string => {
    trackShifts(id, before, context, plus);
    // splitChild and makeNode lines. Only splitChild has full, so its isLeaf is the split's.
    const split = id === "isLeaf" && !before.full ? null : explainSplit(id, before, after, context, plus);
    if (split !== null) return split;
    const key = before.key!;
    const tree = before.tree!;
    const node = before.node!;
    const i = before.i ?? 0;
    switch (id) {
      case "rootFull":
        return tree.root.n === MAX_KEYS ? `The root is full, with ${MAX_KEYS} keys. Split it first, before going down.` : `Insert ${key}. The root has room.`;
      case "makeTop":
        return "Make a new empty root.";
      case "adopt":
        return "The old root becomes its only child.";
      case "newRoot":
        return "The tree now starts at the new root, one level taller.";
      case "splitRoot":
        return "Split the old root in two, under the new one.";
      case "start":
        context.nodes = new Map([[idOf(after.node!), "active"]]);
        return `Start at the root, holding ${keysText(after.node!)}.`;
      case "descend":
        if (node.leaf) return `This node is a leaf: ${key} goes here.`;
        return `This node, holding ${keysText(node)}, is not a leaf. Find the child to go down to.`;
      case "startI":
        return plus ? "Start with the first key." : "Start with the last key.";
      case "scan":
        if (plus) return scanSentence(node, i, key, context, true);
        if (i >= 0) {
          context.compared++;
          context.cell = [idOf(node), i, "compare"];
          return key < node.keys[i] ? `${key} is smaller than ${node.keys[i]}, so look further left.` : `${key} is bigger than ${node.keys[i]}. Stop.`;
        }
        context.cell = null;
        return `${key} is smaller than every key here.`;
      case "prevKey":
        return `i is now ${i - 1}.`;
      case "nextKey":
        return `i is now ${i + 1}.`;
      case "pick":
        context.cell = null;
        return `Go to child ${i + 1}.`;
      case "childFull":
        context.cell = null;
        return node.children[i].n === MAX_KEYS
          ? `Child ${i}, holding ${keysText(node.children[i])}, is full. Split it now, while its parent has room for the middle key.`
          : `Child ${i}, holding ${keysText(node.children[i])}, has room.`;
      case "split":
        return `Split child ${i}.`;
      case "side":
        return (plus ? key >= node.keys[i] : key > node.keys[i])
          ? `${key} is ${plus && key === node.keys[i] ? "equal to" : "bigger than"} the key that came up, ${node.keys[i]}, so go to the right half.`
          : `${key} is smaller than the key that came up, ${node.keys[i]}, so stay with the left half.`;
      case "down": {
        context.nodes.set(idOf(node), "ruledOut");
        const child = node.children[i];
        context.nodes.set(idOf(child), "active");
        return `Go down to child ${i}, holding ${keysText(child)}.`;
      }
      case "leafI":
        return `Make room in the leaf, starting from its last key.`;
      case "shift":
        if (i >= 0 && key < node.keys[i]) {
          context.cell = [idOf(node), i, "compare"];
          return `${node.keys[i]} is bigger than ${key}, so it moves right.`;
        }
        return i >= 0 ? `${node.keys[i]} is smaller than ${key}, so ${key} goes just after it.` : `${key} is the smallest here, so it goes first.`;
      case "move":
        return `Move ${node.keys[i]} one place right.`;
      case "leafPrev":
        return `i is now ${i - 1}.`;
      case "place":
        context.cell = [idOf(node), i + 1, "found"];
        return `Put ${key} at key ${i + 1}.`;
      case "grow":
        context.result = "done";
        return `The leaf holds ${node.n + 1} keys. Every leaf is still at the same depth, so the tree stays balanced.`;
      default:
        throw new Error(`No sentence for line "${id}".`);
    }
  };
}

function explainPlusSearch({ id, before, after }: Stopped<Locals>, context: Context): string {
  const key = before.key!;
  const node = before.node!;
  const i = before.i ?? 0;
  switch (id) {
    case "start":
      context.nodes = new Map([[idOf(after.node!), "active"]]);
      return `Look for ${key}. Start at the root.`;
    case "descend":
      return node.leaf ? "This node is a leaf. If the key is anywhere, it is here." : `This node, holding ${keysText(node)}, only guides the way. Find the child to go down to.`;
    case "startI":
      return "Start with the first key.";
    case "scan":
      return scanSentence(node, i, key, context, true);
    case "nextKey":
      return `i is now ${i + 1}.`;
    case "down": {
      context.nodes.set(idOf(node), "ruledOut");
      context.cell = null;
      const child = node.children[i];
      context.nodes.set(idOf(child), "active");
      return `Go down to child ${i}, holding ${keysText(child)}.`;
    }
    case "leafLoop": {
      const at = after.i ?? i;
      if (at < node.n) {
        context.cell = [idOf(node), at, "compare"];
        return `Look at key ${at}, ${node.keys[at]}.`;
      }
      context.cell = null;
      return "Every key in the leaf has been looked at.";
    }
    case "check":
      context.compared++;
      if (node.keys[i] === key) {
        context.cell = [idOf(node), i, "found"];
        context.result = `leaf ${keysText(node)}`;
        return `${key} is here. Return this leaf.`;
      }
      return `${node.keys[i]} is not ${key}.`;
    case "missing":
      context.result = "null";
      return `Return null: ${key} is not in the tree.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainRange({ id, before, after }: Stopped<Locals>, context: Context): string {
  const low = before.low!;
  const high = before.high!;
  const node = before.node!;
  const i = before.i ?? 0;
  switch (id) {
    case "start":
      context.nodes = new Map([[idOf(after.node!), "active"]]);
      return `Find every key from ${low} to ${high}. Start at the root.`;
    case "descend":
      return node.leaf ? `This leaf is where ${low} would be.` : `Not a leaf yet. Find the child where ${low} would be.`;
    case "startI":
      return "Start with the first key.";
    case "scan":
      return scanSentence(node, i, low, context, true);
    case "nextKey":
      return `i is now ${i + 1}.`;
    case "down": {
      context.nodes.set(idOf(node), "ruledOut");
      context.cell = null;
      const child = node.children[i];
      context.nodes.set(idOf(child), "active");
      return `Go down to child ${i}, holding ${keysText(child)}.`;
    }
    case "startFound":
      return "found will hold the keys in the range.";
    case "startCount":
      return "count is how many there are so far.";
    case "walk":
      if (!node) return "node is null: there are no more leaves.";
      context.nodes.set(idOf(node), "active");
      return `Look along the leaf holding ${keysText(node)}.`;
    case "keyLoop": {
      const at = after.i ?? i;
      if (at < node.n) {
        context.cell = [idOf(node), at, "compare"];
        return `Key ${at} is ${node.keys[at]}.`;
      }
      context.cell = null;
      return "That was the last key in this leaf.";
    }
    case "past":
      context.compared++;
      if (node.keys[i] > high) {
        context.result = `[${context.found.join(", ")}]`;
        return `${node.keys[i]} is past ${high}, and every key after it is bigger. Return the ${context.found.length} key${context.found.length === 1 ? "" : "s"} found.`;
      }
      return `${node.keys[i]} is not past ${high}.`;
    case "inRange":
      return node.keys[i] >= low ? `${node.keys[i]} is at least ${low}: it is in the range.` : `${node.keys[i]} is smaller than ${low}: skip it.`;
    case "take":
      context.found.push(node.keys[i]);
      context.cell = [idOf(node), i, "found"];
      return `Add ${node.keys[i]} to found.`;
    case "more":
      return `count is now ${(before.count ?? 0) + 1}.`;
    case "nextLeaf":
      context.nodes.set(idOf(node), "ruledOut");
      return node.next ? `Follow the link to the next leaf, holding ${keysText(node.next)}. No need to go back up the tree.` : "This was the last leaf.";
    case "end":
      context.result = `[${context.found.join(", ")}]`;
      return `Return the ${context.found.length} key${context.found.length === 1 ? "" : "s"} found.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

const CELL = 5.6;
const GAP = 3;
const LEAF_GAP = 5.6;
const TOP = 8;
const LEVEL = 14;
const HEIGHT = 6.4;

/** Lays out the tree: leaves side by side, each parent centred over its children. Returns each node's box. */
function layoutTree(root: BNode, context: Context, floating: BNode[], plus: boolean, scene: Scene) {
  const boxes = new Map<number, SceneBox>();
  // A node mid-shift shows one more slot, and one losing its middle key still shows it, so no key drops out of view.
  const widened = (node: BNode) => (context.widen.has(idOf(node)) ? 1 : 0);
  const keyCount = (node: BNode) => node.n + widened(node) + (context.lifting === idOf(node) ? 1 : 0);
  const childCount = (node: BNode) => node.n + 1 + widened(node);
  /** The children to lay out, each once: while children shift right, one child sits in two slots for a moment. */
  const childrenOf = (node: BNode) => {
    const seen = new Set<number>();
    const out: BNode[] = [];
    for (let c = 0; c < childCount(node); c++) {
      const child = node.children[c];
      if (child && !seen.has(idOf(child))) {
        seen.add(idOf(child));
        out.push(child);
      }
    }
    return out;
  };
  const width = (node: BNode) => Math.max(keyCount(node), 1) * CELL;
  const span = (node: BNode): number => {
    // B+ leaves sit further apart, to leave room for the arrow from each leaf to the next.
    if (node.leaf || node.n === 0 && node.children.length === 0) return width(node) + (plus ? LEAF_GAP : GAP);
    let total = 0;
    for (const child of childrenOf(node)) total += span(child);
    return Math.max(total, width(node) + GAP);
  };
  const total = span(root);
  const scale = total > 98 ? 98 / total : 1;
  const place = (node: BNode, depth: number, left: number) => {
    const own = span(node);
    const cells: { text: string; tone: Tone }[] = [];
    for (let k = 0; k < keyCount(node); k++) {
      const key = node.keys[k];
      const marked = context.cell && context.cell[0] === idOf(node) && context.cell[1] === k ? context.cell[2] : null;
      // The middle key on its way up to the parent.
      const leaving = context.lifting === idOf(node) && k === node.n;
      cells.push({
        text: key === undefined ? "" : String(key),
        // A slot opened for a shift stays plain until a key moves into it.
        tone: key === undefined ? "idle" : (marked ?? (leaving ? "current" : (context.nodes.get(idOf(node)) ?? "idle"))),
      });
    }
    boxes.set(idOf(node), {
      key: String(idOf(node)),
      x: (left + own / 2) * scale + (100 - total * scale) / 2,
      y: TOP + depth * LEVEL,
      w: width(node),
      h: HEIGHT,
      text: "",
      tone: "idle",
      // A node passed on the way down goes back to plain. One being split shows its keys as in play.
      cells: cells.length > 0 ? cells.map((cell) => ({ ...cell, tone: cell.tone === "ruledOut" ? "idle" : cell.tone === "pivot" ? "active" : cell.tone })) : undefined,
    });
    if (node.leaf) return;
    let at = left;
    for (const child of childrenOf(node)) {
      place(child, depth + 1, at);
      at += span(child);
    }
  };
  place(root, 0, 0);
  // A node that only a variable points at, before it is hung in the tree: drawn beside the node it came from.
  for (const node of floating) {
    if (boxes.has(idOf(node))) continue;
    const anchor = [...boxes.values()].at(-1)!;
    boxes.set(idOf(node), {
      key: String(idOf(node)),
      x: Math.min(94, anchor.x + 10),
      y: anchor.y + 7,
      w: Math.max(node.n, 1) * CELL,
      h: HEIGHT,
      text: "",
      tone: "idle",
      cells: node.n > 0 ? node.keys.slice(0, node.n).map((key) => ({ text: String(key), tone: "current" as Tone })) : undefined,
    });
  }
  // Edges leave a node from between its keys: child c from the gap before key c.
  const drawEdges = (node: BNode) => {
    if (node.leaf) return;
    const box = boxes.get(idOf(node))!;
    const drawn = new Set<number>();
    for (let c = 0; c < childCount(node); c++) {
      const child = node.children[c];
      if (!child || !boxes.has(idOf(child))) continue;
      const to = boxes.get(idOf(child))!;
      const x1 = box.x - box.w / 2 + (keyCount(node) === 0 ? box.w / 2 : c * CELL);
      // A child in two slots for a moment, while children shift right, gets a second edge with its own key.
      const again = drawn.has(idOf(child));
      scene.links.push({ key: `edge ${idOf(child)}${again ? ` from ${c}` : ""}`, x1, y1: box.y + HEIGHT / 2, x2: to.x, y2: to.y - HEIGHT / 2 - 0.4, tone: "idle", arrow: false });
      if (again) continue;
      drawn.add(idOf(child));
      drawEdges(child);
    }
  };
  drawEdges(root);
  if (plus) {
    // Leaf links, left to right along the bottom.
    const leaves: BNode[] = [];
    const collect = (node: BNode) => {
      if (node.leaf) leaves.push(node);
      else for (const child of childrenOf(node)) collect(child);
    };
    collect(root);
    const linked = new Set<number>();
    for (const node of [...leaves, ...floating]) {
      // A new leaf can be both hung in the tree and still held by a variable: link it once.
      if (!node.next || linked.has(idOf(node))) continue;
      linked.add(idOf(node));
      const from = boxes.get(idOf(node));
      const to = boxes.get(idOf(node.next));
      if (!from || !to) continue;
      scene.links.push({
        key: `next ${idOf(node)}`,
        x1: from.x + from.w / 2 + 0.4,
        y1: from.y,
        x2: to.x - to.w / 2 - 0.4,
        y2: to.y,
        tone: "done",
        arrow: true,
      });
    }
  }
  scene.boxes.push(...boxes.values());
  return boxes;
}

function drawB(after: Locals, context: Context, plus: boolean, strips: StructureFrame["strips"]): StructureFrame {
  const scene: Scene = emptyScene(100, 56);
  const world = after.$args![0];
  const tree = "root" in world ? (world as BTree) : null;
  const root = tree ? tree.root : (world as BNode);
  // Inside makeNode, the caller's variables are out of sight but still there. Keep showing them for those steps.
  const inMakeNode = typeof after.leaf === "boolean";
  if (!inMakeNode) context.held = { node: after.node, parent: after.parent, full: after.full, right: after.right, top: after.top };
  const shown = context.held;
  const floating = [shown.top, shown.right].filter((node): node is BNode => !!node);
  const boxes = layoutTree(root, context, floating, plus, scene);
  const marks: Parameters<typeof pointers>[1] = [];
  for (const name of ["node", "parent", "full", "right", "top"] as const) {
    const node = shown[name];
    if (node && typeof node === "object") marks.push({ name, box: boxes.get(idOf(node)), side: name === "parent" ? ["above", "right", "left"] : ["below", "right", "left"], tone: "current" });
  }
  pointers(scene, marks);
  return {
    scene,
    description: `${plus ? "B+ tree" : "B-tree"} holding ${keysOf({ root }, plus).join(", ")}.`,
    strips,
    count: { value: context.compared, label: "keys compared" },
  };
}

const start = (): Context => ({ nodes: new Map(), cell: null, result: null, compared: 0, found: [], widen: new Set(), lifting: null, held: {} });

function returnedStrip(context: Context) {
  return strip("Returned", context.result === null ? "not yet" : "by the call", context.result === null ? [] : [context.result], "found");
}

function treeProblem(keys: number[], plus: boolean): string | null {
  if (keys.length > MAX_START + 1) return `Use at most ${MAX_START} keys.`;
  const tree = buildBTree(keys, plus);
  if (depthOf(tree.root) > 3) return "These keys make a tree more than 3 levels deep, which won't fit.";
  return null;
}

function check(plus: boolean) {
  return ({ values, value, index }: StructureInput, operation: string) => {
    const problem = treeProblem(values, plus);
    if (problem) return { field: "values" as const, message: problem };
    if (value < 1 || value > 99) return { field: "value" as const, message: "Use a key from 1 to 99." };
    if (operation === "insert") {
      if (values.includes(value)) return { field: "value" as const, message: `${value} is already in the tree. Each key goes in once.` };
      const deeper = treeProblem([...values, value], plus);
      if (deeper) return { field: "value" as const, message: "Adding this key would make the tree too big to fit. Try another." };
    }
    if (operation === "range" && (index < value || index > 99)) return { field: "index" as const, message: "To must be at least From, and at most 99." };
    return null;
  };
}

function random(plus: boolean) {
  return (operation: string): StructureInput => {
    for (;;) {
      const values = randomDistinct(randomInt(4, MAX_START));
      if (treeProblem(values, plus)) continue;
      if (operation === "range") {
        const sorted = [...values].sort((a, b) => a - b);
        const from = sorted[randomInt(0, Math.floor(sorted.length / 2))] - randomInt(0, 3);
        return { values, value: Math.max(1, from), index: Math.min(99, from + randomInt(10, 40)) };
      }
      const value = operation === "insert" ? missingValue(values) : Math.random() < 0.8 ? presentValue(values) : missingValue(values);
      if (operation === "insert" && treeProblem([...values, value], plus)) continue;
      return { values, value, index: 0 };
    }
  };
}

const keyStrip = (label: string, after: Locals) => strip(label, "the key", [after.$args![1] as number], "current");

const searchWatch = ["tree", "key", "node", "i"];
const insertWatch = ["tree", "key", "top", "node", "i", "parent", "full", "right", "j", "leaf"];

export const bTree = structure({
  slug: "b-tree",
  name: "B-tree",
  summary:
    "A balanced search tree whose nodes hold several keys, so it stays shallow. Here a node holds up to 3 keys. A full node splits in two before a key goes into it, and the middle key moves up.",
  fact: { label: "Keys in a node", value: `1 to ${MAX_KEYS}` },
  legend: [
    { tone: "active", label: "Node in play" },
    { tone: "compare", label: "Key compared" },
    { tone: "current", label: "Key moved up" },
    { tone: "found", label: "The answer" },
  ],
  contents: {
    label: "Keys, in the order they go in",
    hint: `Type up to ${MAX_START} different whole numbers from 1 to 99. They go into the tree one at a time, splitting nodes as they fill.`,
    min: 1,
    max: MAX_START,
    unique: true,
  },
  // The root and one child are full, so 25 splits both on its way down.
  sample: { values: [10, 20, 30, 40, 50, 60, 70, 15, 35], value: 25, index: 0 },
  operations: [
    {
      id: "search",
      label: "Search",
      verb: "Search",
      fields: [{ name: "value", label: "Key" }],
      time: { best: "O(log n)", worst: "O(log n)" },
      adapt: (input) => ({ ...input, value: input.values.includes(35) ? 35 : input.values[input.values.length - 1] }),
      variants: [
        {
          id: "iterative",
          label: "Iterative",
          space: "O(1)",
          code: searchIterative,
          run: traced<Locals, Context, StructureInput, StructureFrame>(searchIterative, {
            watch: searchWatch,
            deep: true,
            start,
            args: (input) => [buildBTree(input.values, false), input.value],
            finish: () => ({}),
            explain: explainSearch,
            draw: (after, context) => drawB(after, context, false, [keyStrip("Looking for", after), returnedStrip(context)]),
          }),
        },
        {
          id: "recursive",
          label: "Recursive",
          // One call for each level.
          space: "O(log n)",
          code: searchRecursive,
          run: traced<Locals, Context, StructureInput, StructureFrame>(searchRecursive, {
            watch: ["key", "node", "i"],
            deep: true,
            start,
            args: (input) => [buildBTree(input.values, false).root, input.value],
            finish: () => ({}),
            explain: explainSearchRecursive,
            draw: (after, context) => drawB(after, context, false, [keyStrip("Looking for", after), returnedStrip(context)]),
          }),
        },
      ],
    },
    {
      id: "insert",
      label: "Insert",
      verb: "Insert",
      fields: [{ name: "value", label: "Key" }],
      time: { best: "O(log n)", worst: "O(log n)" },
      adapt: (input) => ({ ...input, value: input.values.includes(25) ? missingValue(input.values) : 25 }),
      variants: [
        {
          id: "iterative",
          label: "Iterative",
          space: "O(1)",
          code: bInsert,
          run: traced<Locals, Context, StructureInput, StructureFrame>(bInsert, {
            watch: insertWatch,
            deep: true,
            start,
            args: (input) => [buildBTree(input.values, false), input.value],
            finish: () => ({}),
            explain: explainInsert(false),
            draw: (after, context) => drawB(after, context, false, [keyStrip("Inserting", after), returnedStrip(context)]),
          }),
        },
      ],
    },
  ],
  check: check(false),
  random: random(false),
});

export const bPlusTree = structure({
  slug: "b-plus-tree",
  name: "B+ tree",
  summary:
    "Like a B-tree, but every key lives in a leaf, and the leaves are linked left to right. Keys inside the tree are copies that only guide the way, so a range is one walk down and then along the leaves.",
  fact: { label: "Keys live in", value: "The leaves" },
  legend: [
    { tone: "active", label: "Node in play" },
    { tone: "compare", label: "Key compared" },
    { tone: "current", label: "Key copied or moved up" },
    { tone: "found", label: "The answer" },
  ],
  contents: {
    label: "Keys, in the order they go in",
    hint: `Type up to ${MAX_START} different whole numbers from 1 to 99. They go into the tree one at a time. A full leaf splits and copies its middle key up.`,
    min: 1,
    max: MAX_START,
    unique: true,
  },
  sample: { values: [10, 20, 30, 40, 50, 60, 70, 15, 35], value: 25, index: 55 },
  operations: [
    {
      id: "search",
      label: "Search",
      verb: "Search",
      fields: [{ name: "value", label: "Key" }],
      time: { best: "O(log n)", worst: "O(log n)" },
      adapt: (input) => ({ ...input, value: input.values.includes(35) ? 35 : input.values[input.values.length - 1] }),
      variants: [
        {
          id: "iterative",
          label: "Iterative",
          space: "O(1)",
          code: plusSearch,
          run: traced<Locals, Context, StructureInput, StructureFrame>(plusSearch, {
            watch: searchWatch,
            deep: true,
            start,
            args: (input) => [buildBTree(input.values, true), input.value],
            finish: () => ({}),
            explain: explainPlusSearch,
            draw: (after, context) => drawB(after, context, true, [keyStrip("Looking for", after), returnedStrip(context)]),
          }),
        },
      ],
    },
    {
      id: "insert",
      label: "Insert",
      verb: "Insert",
      fields: [{ name: "value", label: "Key" }],
      time: { best: "O(log n)", worst: "O(log n)" },
      adapt: (input) => ({ ...input, value: input.values.includes(25) ? missingValue(input.values) : 25 }),
      variants: [
        {
          id: "iterative",
          label: "Iterative",
          space: "O(1)",
          code: plusInsert,
          run: traced<Locals, Context, StructureInput, StructureFrame>(plusInsert, {
            watch: insertWatch,
            deep: true,
            start,
            args: (input) => [buildBTree(input.values, true), input.value],
            finish: () => ({}),
            explain: explainInsert(true),
            draw: (after, context) => drawB(after, context, true, [keyStrip("Inserting", after), returnedStrip(context)]),
          }),
        },
      ],
    },
    {
      id: "range",
      label: "Range",
      verb: "Find range",
      fields: [
        { name: "value", label: "From" },
        { name: "index", label: "To" },
      ],
      time: { best: "O(log n)", worst: "O(n)" },
      adapt: (input) => {
        const sorted = [...input.values].sort((a, b) => a - b);
        const from = sorted[Math.floor(sorted.length / 3)] ?? 1;
        return { ...input, value: from, index: Math.min(99, from + 30) };
      },
      variants: [
        {
          id: "iterative",
          label: "Iterative",
          space: "O(k)",
          code: plusRange,
          run: traced<Locals, Context, StructureInput, StructureFrame>(plusRange, {
            watch: ["tree", "low", "high", "node", "i", "count"],
            deep: true,
            start,
            args: (input) => [buildBTree(input.values, true), input.value, input.index],
            finish: () => ({}),
            explain: explainRange,
            draw: (after, context) =>
              drawB(after, context, true, [
                strip("Range", "from and to", [after.$args![1] as number, after.$args![2] as number], "current"),
                strip("Found", "so far", [...context.found], "found"),
              ]),
          }),
        },
      ],
    },
  ],
  check: check(true),
  random: random(true),
});
