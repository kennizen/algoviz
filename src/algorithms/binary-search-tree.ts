import { identity } from "@/engine/trace";
import type { CodeLine } from "@/engine/types";
import { binaryLayout, emptyScene, linkBetween, pointers, strip, type LayoutNode, type Scene, type SceneBox, type StructureFrame } from "./scene";
import type { Tone } from "./sort-frame";
import { missingValue, presentValue, randomDistinct, randomInt, structure, type StructureInput } from "./structure";
import { buildTree, MAX_TREE_DEPTH, MAX_TREE_NODES, treeDepth, type TreeNode } from "./tree";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** As CLRS gives it: walk down from the root, one step behind with parent, then hang the new node from parent. */
const insertIterative: CodeLine[] = [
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
const insertRecursive: CodeLine[] = [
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
  next?: TreeNode | null;
  parentOfNext?: TreeNode | null;
  child?: TreeNode | null;
  $args?: [TreeNode | null, number];
  $returned?: unknown;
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
  /** Search and delete: nodes to mark, by identity. */
  marks: Map<number, Tone>;
  /** Search and delete: the open calls, by the identity of their node. -1 is a call on null. */
  stack: number[];
  result: string | null;
  /** Where each node was last drawn, so a node taken out of the tree drops from where it was. */
  places: Map<number, { x: number; y: number }>;
  /** Delete: the node cut out of the tree. It stays in view, faded, whichever call holds it. */
  removed: TreeNode | null;
  /**
   * Recursive only: on a return line, the variables of the call that returns. After the line runs, the caller's
   * variables are in scope, so without this the pointers would jump up a level before the sentence says so.
   */
  frame: Locals | null;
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

function explainInsertIterative({ id, before }: Stopped<Locals>, context: Context): string {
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

function explainInsertRecursive({ id, before, after }: Stopped<Locals>, context: Context): string {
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

const searchIterative: CodeLine[] = [
  { text: "function search(root, value) {" },
  { id: "start", text: "  let node = root;" },
  { id: "loop", text: "  while (node !== null) {" },
  { id: "check", text: "    if (value === node.value) return node;" },
  { id: "side", text: "    if (value < node.value) {" },
  { id: "goLeft", text: "      node = node.left;" },
  { text: "    } else {" },
  { id: "goRight", text: "      node = node.right;" },
  { text: "    }" },
  { text: "  }" },
  { id: "missing", text: "  return null;" },
  { text: "}" },
];

const searchRecursive: CodeLine[] = [
  { text: "function search(node, value) {" },
  { id: "end", text: "  if (node === null) return null;" },
  { id: "check", text: "  if (value === node.value) return node;" },
  { id: "side", text: "  if (value < node.value) {" },
  { id: "goLeft", text: "    return search(node.left, value);" },
  { text: "  }" },
  { id: "goRight", text: "  return search(node.right, value);" },
  { text: "}" },
];

const deleteIterative: CodeLine[] = [
  { text: "function remove(root, value) {" },
  { id: "startParent", text: "  let parent = null;" },
  { id: "startNode", text: "  let node = root;" },
  { id: "find", text: "  while (node !== null && node.value !== value) {" },
  { id: "moveParent", text: "    parent = node;" },
  { id: "side", text: "    if (value < node.value) {" },
  { id: "goLeft", text: "      node = node.left;" },
  { text: "    } else {" },
  { id: "goRight", text: "      node = node.right;" },
  { text: "    }" },
  { text: "  }" },
  { id: "missing", text: "  if (node === null) return root;" },
  { text: "  // Two children: copy in the smallest on the right." },
  { id: "two", text: "  if (node.left !== null && node.right !== null) {" },
  { id: "startNextParent", text: "    let parentOfNext = node;" },
  { id: "startNext", text: "    let next = node.right;" },
  { id: "toMin", text: "    while (next.left !== null) {" },
  { id: "moveNextParent", text: "      parentOfNext = next;" },
  { id: "nextLeft", text: "      next = next.left;" },
  { text: "    }" },
  { id: "copy", text: "    node.value = next.value;" },
  { text: "    // Now remove next, which has no left child." },
  { id: "aimParent", text: "    parent = parentOfNext;" },
  { id: "aimNode", text: "    node = next;" },
  { text: "  }" },
  { text: "  // node has one child at most. It takes node's place." },
  { id: "child", text: "  let child = node.left;" },
  { id: "otherChild", text: "  if (child === null) child = node.right;" },
  { id: "newRoot", text: "  if (parent === null) return child;" },
  { id: "whichSide", text: "  if (parent.left === node) {" },
  { id: "hangLeft", text: "    parent.left = child;" },
  { text: "  } else {" },
  { id: "hangRight", text: "    parent.right = child;" },
  { text: "  }" },
  { id: "done", text: "  return root;" },
  { text: "}" },
];

const deleteRecursive: CodeLine[] = [
  { text: "function remove(node, value) {" },
  { id: "empty", text: "  if (node === null) return null;" },
  { id: "less", text: "  if (value < node.value) {" },
  { id: "goLeft", text: "    node.left = remove(node.left, value);" },
  { id: "backLeft", text: "    return node;" },
  { text: "  }" },
  { id: "more", text: "  if (value > node.value) {" },
  { id: "goRight", text: "    node.right = remove(node.right, value);" },
  { id: "backRight", text: "    return node;" },
  { text: "  }" },
  { text: "  // Found it. With a side empty, the other side" },
  { text: "  // takes its place." },
  { id: "noLeft", text: "  if (node.left === null) return node.right;" },
  { id: "noRight", text: "  if (node.right === null) return node.left;" },
  { text: "  // Two children: copy in the smallest on the right." },
  { id: "startNext", text: "  let next = node.right;" },
  { id: "toMin", text: "  while (next.left !== null) {" },
  { id: "nextLeft", text: "    next = next.left;" },
  { text: "  }" },
  { id: "copy", text: "  node.value = next.value;" },
  { id: "removeNext", text: "  node.right = remove(node.right, next.value);" },
  { id: "back", text: "  return node;" },
  { text: "}" },
];

const idOf = (node: TreeNode | null | undefined) => (node ? identity(node) : -1);
const valueOf = (node: TreeNode | null | undefined) => (node ? String(node.value) : "null");

/** Search and delete: follows the open calls by node, the way a debugger's call stack does. */
function followStack(context: Context, node: TreeNode | null | undefined) {
  if (node === undefined) {
    context.stack = [];
    return;
  }
  const key = idOf(node);
  const at = context.stack.lastIndexOf(key);
  context.stack = at >= 0 ? context.stack.slice(0, at + 1) : [...context.stack, key];
}

/** Marks a node as on the way down, and the one before it as passed. */
function arrive(context: Context, node: TreeNode) {
  for (const [key, tone] of context.marks) if (tone === "current") context.marks.set(key, "compare");
  context.marks.set(identity(node), "current");
}

function explainSearchIterative({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { value, node } = before;
  switch (id) {
    case "start":
      if (after.node) arrive(context, after.node);
      return after.node ? `Look for ${value}. Start at the root, ${after.node.value}.` : "The tree is empty.";
    case "loop":
      return node ? `There is a node here, holding ${node.value}.` : `node is null: there is nowhere left to look.`;
    case "check":
      context.comparisons++;
      if (value === node!.value) {
        context.marks.set(identity(node!), "found");
        context.result = `node ${value}`;
        return `${node!.value} is ${value}. Return this node.`;
      }
      return `${node!.value} is not ${value}.`;
    case "side":
      context.comparisons++;
      return value < node!.value ? `${value} is smaller than ${node!.value}, so it can only be on the left.` : `${value} is bigger than ${node!.value}, so it can only be on the right.`;
    case "goLeft":
    case "goRight": {
      const side = id === "goLeft" ? "left" : "right";
      if (after.node) arrive(context, after.node);
      return after.node ? `Go ${side}, to ${after.node.value}. Everything on the other side is ruled out.` : `Go ${side}. ${node!.value} has no ${side} child.`;
    }
    case "missing":
      context.result = "null";
      return `Return null: ${value} is not in the tree. Only one path from the root was checked.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainSearchRecursive({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { value, node } = before;
  followStack(context, after.node);
  switch (id) {
    case "end":
      if (node === null) {
        context.result = "null";
        return `This call got null: ${value} is not in the tree. Return null, back up through every call.`;
      }
      arrive(context, node!);
      return context.stack.length <= 1 ? `Look for ${value}, starting at the root, ${node!.value}.` : `A call on ${node!.value}.`;
    case "check":
      context.comparisons++;
      if (value === node!.value) {
        context.marks.set(identity(node!), "found");
        context.result = `node ${value}`;
        return `${node!.value} is ${value}. Return this node, back up through every call.`;
      }
      return `${node!.value} is not ${value}.`;
    case "side":
      context.comparisons++;
      return value < node!.value ? `${value} is smaller than ${node!.value}: search the left side.` : `${value} is bigger than ${node!.value}: search the right side.`;
    case "goLeft":
    case "goRight": {
      const side = id === "goLeft" ? "left" : "right";
      const child = side === "left" ? node!.left : node!.right;
      return child ? `Call search on the ${side} child, ${child.value}, and return whatever it finds.` : `Call search on the ${side} child, which is empty.`;
    }
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainDeleteIterative({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { value, node, parent, next, parentOfNext, child } = before;
  switch (id) {
    case "startParent":
      return `Delete ${value}. parent stays one step behind node, so node's place can be changed.`;
    case "startNode":
      if (after.node) arrive(context, after.node);
      return after.node ? `Start at the root, ${after.node.value}.` : "The tree is empty.";
    case "find":
      if (!node) return `node is null: ${value} is not in the tree.`;
      context.comparisons++;
      if (node.value === value) {
        context.marks.set(identity(node), "pivot");
        return `${node.value} is the one to delete.`;
      }
      return `${node.value} is not ${value}. Keep looking.`;
    case "moveParent":
      return `parent moves to ${node!.value}.`;
    case "side":
      context.comparisons++;
      return value < node!.value ? `${value} is smaller, so go left.` : `${value} is bigger, so go right.`;
    case "goLeft":
    case "goRight":
      if (after.node) arrive(context, after.node);
      return after.node ? `Go to ${after.node.value}.` : `There is no ${id === "goLeft" ? "left" : "right"} child.`;
    case "missing":
      if (node === null) {
        context.result = "root";
        return `Return the root as it was: there is nothing to delete.`;
      }
      return `Found ${value}.`;
    case "two":
      return node!.left && node!.right
        ? `${node!.value} has two children, so it can't simply be cut out. Its place goes to the next bigger value: the smallest on its right.`
        : `${node!.value} has ${node!.left || node!.right ? "one child" : "no children"}, so it can be cut out directly.`;
    case "startNextParent":
      return `parentOfNext starts at ${node!.value}.`;
    case "startNext":
      context.marks.set(identity(after.next!), "waiting");
      return `Step right once, to ${after.next!.value}. The smallest value there is as far left as it goes.`;
    case "toMin":
      return next!.left ? `${next!.value} has a left child, so there is something smaller.` : `${next!.value} has no left child: it is the next bigger value after ${value}.`;
    case "moveNextParent":
      return `parentOfNext moves to ${next!.value}.`;
    case "nextLeft":
      context.marks.delete(identity(next!));
      context.marks.set(identity(after.next!), "waiting");
      return `Go left, to ${after.next!.value}.`;
    case "copy":
      context.marks.set(identity(node!), "current");
      return `Copy ${next!.value} into the node that held ${value}. The tree is still in order, but now ${next!.value} is in it twice.`;
    case "aimParent":
      return `The copy at the bottom must go. Its parent is ${parentOfNext!.value}.`;
    case "aimNode":
      context.marks.set(identity(next!), "pivot");
      return `node is now the bottom ${next!.value}, which has no left child.`;
    case "child":
      return `Its left child is ${valueOf(node!.left)}.`;
    case "otherChild":
      return child === null ? `No left child, so take the right child, ${valueOf(node!.right)}.` : `It has a left child, ${child!.value}.`;
    case "newRoot":
      if (parent === null) {
        context.result = valueOf(child);
        return child ? `${node!.value} was the root. Its child, ${child.value}, becomes the new root.` : `${node!.value} was the only node. The tree is now empty.`;
      }
      return `${node!.value} hangs from ${parent!.value}.`;
    case "whichSide":
      return parent!.left === node ? `${node!.value} is ${parent!.value}'s left child.` : `${node!.value} is ${parent!.value}'s right child.`;
    case "hangLeft":
    case "hangRight":
      context.marks.set(identity(node!), "ruledOut");
      return child ? `Hang ${child.value} in ${node!.value}'s place. ${node!.value} drops out of the tree.` : `Put null in ${node!.value}'s place. ${node!.value} drops out of the tree.`;
    case "done":
      context.result = "root";
      return `Return the root. ${value} is gone, and every value is still smaller on the left and bigger on the right.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainDeleteRecursive({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { value, node, next } = before;
  followStack(context, after.node);
  switch (id) {
    case "empty":
      if (node === null) return `This call got null: ${value} is not in the tree. Return null, so nothing changes.`;
      arrive(context, node!);
      return context.stack.length <= 1 ? `Delete ${value}, starting at the root, ${node!.value}.` : `A call on ${node!.value}.`;
    case "less":
      context.comparisons++;
      return value < node!.value ? `${value} is smaller than ${node!.value}, so it is on the left.` : `${value} is not smaller than ${node!.value}.`;
    case "goLeft":
    case "goRight": {
      const side = id === "goLeft" ? "left" : "right";
      return `Delete ${value} from the ${side} side. Whatever comes back becomes the new ${side} child.`;
    }
    case "backLeft":
    case "backRight":
      return `Back at ${node!.value}. Return it, so its parent keeps it in place.`;
    case "more":
      context.comparisons++;
      if (value > node!.value) return `${value} is bigger than ${node!.value}, so it is on the right.`;
      context.marks.set(identity(node!), "pivot");
      return `${value} is not bigger either: this is the node to delete.`;
    case "noLeft":
      if (node!.left === null) {
        context.marks.set(identity(node!), "ruledOut");
        context.removed = node!;
        return `${node!.value} has no left child. Return its right child, ${valueOf(node!.right)}, to take its place.`;
      }
      return `${node!.value} has a left child.`;
    case "noRight":
      if (node!.right === null) {
        context.marks.set(identity(node!), "ruledOut");
        context.removed = node!;
        return `${node!.value} has no right child. Return its left child, ${valueOf(node!.left)}, to take its place.`;
      }
      return `It has a right child too. Its place goes to the next bigger value: the smallest on its right.`;
    case "startNext":
      context.marks.set(identity(after.next!), "waiting");
      return `Step right once, to ${after.next!.value}.`;
    case "toMin":
      return next!.left ? `${next!.value} has a left child, so there is something smaller.` : `${next!.value} has no left child: it is the next bigger value.`;
    case "nextLeft":
      context.marks.delete(identity(next!));
      context.marks.set(identity(after.next!), "waiting");
      return `Go left, to ${after.next!.value}.`;
    case "copy":
      context.marks.set(identity(node!), "current");
      return `Copy ${next!.value} into this node. Now ${next!.value} is in the tree twice.`;
    case "removeNext":
      return `Delete the other ${next!.value} from the right side. It has no left child, so that is easy.`;
    case "back":
      if (context.stack.length === 0) {
        context.result = "root";
        return `Return ${node!.value}, the root. ${value} is gone.`;
      }
      return `Return ${node!.value}, so its parent keeps it in place.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

const LEVEL = 12.5;
const TOP = 7;
const NODE = 7.4;

/** Draws the tree from a snapshot. Nodes are followed by identity, so a moved node glides to its new place. */
function drawBst(
  root: TreeNode | null,
  locals: Record<string, TreeNode | null | undefined>,
  context: Context,
  tone: (node: TreeNode) => Tone,
  strips: StructureFrame["strips"],
  /** A node cut out of the tree, drawn faded below where it was, with no pointer of its own. */
  removed: TreeNode | null = null,
): StructureFrame {
  const scene: Scene = emptyScene(100, 64);
  const layoutOf = (node: TreeNode | null): LayoutNode | null =>
    node ? { key: String(identity(node)), left: layoutOf(node.left), right: layoutOf(node.right) } : null;
  const { places, parents } = binaryLayout(layoutOf(root), 100, TOP, LEVEL);
  const boxes = new Map<number, SceneBox>();
  const nodes = new Map<number, TreeNode>();
  const collect = (node: TreeNode | null) => {
    if (!node) return;
    nodes.set(identity(node), node);
    collect(node.left);
    collect(node.right);
  };
  collect(root);
  for (const [key, node] of nodes) {
    const { x, y } = places.get(String(key))!;
    boxes.set(key, { key: String(key), x, y, w: NODE, h: NODE, round: true, text: String(node.value), tone: tone(node) });
  }
  // A node that only a variable points at: the new node before it is hung, or one just cut out.
  for (const node of [...Object.values(locals), removed]) {
    if (!node || boxes.has(identity(node))) continue;
    const key = identity(node);
    const last = context.places.get(key);
    const parent = locals.parent && boxes.get(identity(locals.parent));
    const spot = last
      ? { x: last.x, y: last.y + 6 }
      : parent
        ? { x: parent.x + (node.value < Number(parent.text) ? -6 : 6), y: parent.y + LEVEL }
        : { x: 8, y: TOP };
    boxes.set(key, { key: String(key), ...spot, w: NODE, h: NODE, round: true, text: String(node.value), tone: tone(node) });
  }
  scene.boxes.push(...boxes.values());
  for (const [from, to] of parents) scene.links.push(linkBetween(`edge ${to}`, boxes.get(Number(from))!, boxes.get(Number(to))!, "idle", false));
  // Only nodes in the tree record their place, so one that has dropped out stays put instead of sinking every step.
  for (const key of nodes.keys()) context.places.set(key, { x: boxes.get(key)!.x, y: boxes.get(key)!.y });

  const marks: Parameters<typeof pointers>[1] = [];
  for (const [name, node] of Object.entries(locals)) if (node) marks.push({ name, box: boxes.get(identity(node)), side: ["below", "right", "left", "above"], tone: "current" });
  pointers(scene, marks);

  const inorder: number[] = [];
  const walk = (node: TreeNode | null) => {
    if (!node) return;
    walk(node.left);
    inorder.push(node.value);
    walk(node.right);
  };
  walk(root);
  return {
    scene,
    description: `Binary search tree holding ${inorder.join(", ") || "nothing"}.`,
    strips,
    count: { value: context.comparisons, label: "compared" },
  };
}

const start = ({ values, value }: StructureInput): Context => ({
  root: buildTree(values),
  value,
  path: [],
  current: null,
  calls: [],
  added: null,
  alreadyThere: false,
  comparisons: 0,
  marks: new Map(),
  stack: [],
  result: null,
  places: new Map(),
  removed: null,
  frame: null,
});

const args = ({ values, value }: StructureInput) => [buildTree(values), value];

/** The root to draw: the argument, until the call returns. Then what it returned, which delete may have changed. */
function rootOf(after: Locals, changes: boolean): TreeNode | null {
  if (changes && "$returned" in after) return (after.$returned as TreeNode | null) ?? null;
  return after.$args![0];
}

/** Insert marks nodes by value, as its sentences do. */
function insertTone(context: Context) {
  return (node: TreeNode): Tone => {
    if (node.value === context.added || (context.alreadyThere && node.value === context.value)) return "found";
    if (node.value === context.current) return "current";
    if (context.path.includes(node.value)) return "compare";
    return "active";
  };
}

const markTone = (context: Context) => (node: TreeNode): Tone => context.marks.get(identity(node)) ?? "active";

function insertStrips(context: Context) {
  return [
    strip("Inserting", context.alreadyThere ? "already in the tree" : context.added !== null ? "now in the tree" : "the new value", [context.value], context.added !== null || context.alreadyThere ? "found" : "current"),
    strip("Path", "from the root", [...context.path], "compare"),
  ];
}

function answerStrips(label: string, value: number, context: Context) {
  return [
    strip(label, "the value", [value], "current"),
    strip("Returned", context.result === null ? "not yet" : "by the call", context.result === null ? [] : [context.result], "found"),
  ];
}

function variant(
  id: "iterative" | "recursive",
  code: CodeLine[],
  space: string,
  watch: string[],
  explain: (stop: Stopped<Locals>, context: Context) => string,
  draw: (after: Locals, context: Context) => StructureFrame,
) {
  // A recursive call's return line shows that call's own pointers. The tree still shows what the line left.
  const textOf = new Map(code.map((line) => [line.id, line.text]));
  const explainLine = (stop: Stopped<Locals>, context: Context) => {
    context.frame = id === "recursive" && /\breturn\b/.test(textOf.get(stop.id) ?? "") ? stop.before : null;
    return explain(stop, context);
  };
  return {
    id,
    label: id === "iterative" ? "Iterative" : "Recursive",
    space,
    code,
    run: traced<Locals, Context, StructureInput, StructureFrame>(code, { watch, deep: true, start, args, finish: () => ({}) as Locals, explain: explainLine, draw }),
  };
}

const pick = (after: Locals, names: string[]) => Object.fromEntries(names.map((name) => [name, after[name] as TreeNode | null | undefined]));

/** Why the values won't make a tree that fits, or null when they will. */
function treeProblem(values: number[]): string | null {
  if (values.length > MAX_TREE_NODES) return `Use at most ${MAX_TREE_NODES} numbers.`;
  if (treeDepth(buildTree(values)) > MAX_TREE_DEPTH) return `These numbers make a tree more than ${MAX_TREE_DEPTH} levels deep, which won't fit. Try putting a middle value first.`;
  return null;
}

export const binarySearchTree = structure({
  slug: "binary-search-tree",
  name: "Binary search tree",
  summary:
    "Every value on a node's left is smaller and every value on its right is bigger. So each step down rules out a whole side, whether adding, finding or deleting.",
  // h is the tree's height: about log n when it is balanced, and n when it is one long chain.
  fact: { label: "Goes", value: "Left if smaller" },
  legend: [
    { tone: "active", label: "In the tree" },
    { tone: "compare", label: "On the way down" },
    { tone: "current", label: "Here now" },
    { tone: "pivot", label: "Being deleted" },
    { tone: "found", label: "The answer" },
  ],
  contents: {
    label: "Numbers, in the order they go in",
    hint: `Type 2 to ${MAX_TREE_NODES} different whole numbers from 1 to 99. They go into the tree in that order: smaller values go left, bigger ones go right. The tree can be ${MAX_TREE_DEPTH} levels deep.`,
    min: 2,
    max: MAX_TREE_NODES,
    unique: true,
  },
  // 45 goes left, right, then right again to a new place under 40.
  sample: { values: [50, 30, 70, 20, 40, 60, 80, 35, 65], value: 45, index: 0 },
  operations: [
    {
      id: "insert",
      label: "Insert",
      verb: "Insert",
      fields: [{ name: "value", label: "Value" }],
      time: { best: "O(log n)", worst: "O(n)" },
      adapt: (input) => ({ ...input, value: input.values.includes(45) ? missingValue(input.values) : 45 }),
      variants: [
        variant("iterative", insertIterative, "O(1)", ["root", "value", "node", "parent"], explainInsertIterative, (after, context) =>
          drawBst(after.$args![0], pick(after, ["node", "parent"]), context, insertTone(context), insertStrips(context)),
        ),
        // One call for each level walked down.
        variant("recursive", insertRecursive, "O(h)", ["value", "node"], explainInsertRecursive, (after, context) =>
          drawBst(after.$args![0], pick(context.frame ?? after, ["node"]), context, insertTone(context), insertStrips(context)),
        ),
      ],
    },
    {
      id: "search",
      label: "Search",
      verb: "Search",
      fields: [{ name: "value", label: "Value" }],
      time: { best: "O(1)", worst: "O(n)" },
      adapt: (input) => ({ ...input, value: input.values.includes(65) ? 65 : input.values[input.values.length - 1] }),
      variants: [
        variant("iterative", searchIterative, "O(1)", ["root", "value", "node"], explainSearchIterative, (after, context) =>
          drawBst(after.$args![0], pick(after, ["node"]), context, markTone(context), answerStrips("Looking for", after.$args![1], context)),
        ),
        variant("recursive", searchRecursive, "O(h)", ["value", "node"], explainSearchRecursive, (after, context) =>
          drawBst(after.$args![0], pick(context.frame ?? after, ["node"]), context, markTone(context), answerStrips("Looking for", after.$args![1], context)),
        ),
      ],
    },
    {
      id: "delete",
      label: "Delete",
      verb: "Delete",
      fields: [{ name: "value", label: "Value" }],
      time: { best: "O(log n)", worst: "O(n)" },
      // 30 has two children, so the next bigger value, 35, takes its place.
      adapt: (input) => ({ ...input, value: input.values.includes(30) ? 30 : input.values[0] }),
      variants: [
        variant(
          "iterative",
          deleteIterative,
          "O(1)",
          ["root", "value", "node", "parent", "next", "parentOfNext", "child"],
          explainDeleteIterative,
          (after, context) =>
            drawBst(rootOf(after, true), pick(after, ["node", "parent", "next"]), context, markTone(context), answerStrips("Deleting", after.$args![1], context)),
        ),
        variant("recursive", deleteRecursive, "O(h)", ["value", "node", "next"], explainDeleteRecursive, (after, context) =>
          drawBst(rootOf(after, true), pick(context.frame ?? after, ["node", "next"]), context, markTone(context), answerStrips("Deleting", after.$args![1], context), context.removed),
        ),
      ],
    },
  ],
  check: ({ values, value }, operation) => {
    const problem = treeProblem(values);
    if (problem) return { field: "values", message: problem };
    if (value < 1 || value > 99) return { field: "value", message: "Use a whole number from 1 to 99." };
    if (operation === "insert" && !values.includes(value)) {
      if (values.length + 1 > MAX_TREE_NODES) return { field: "value", message: `The tree can hold at most ${MAX_TREE_NODES} numbers.` };
      if (treeDepth(buildTree([...values, value])) > MAX_TREE_DEPTH) return { field: "value", message: `Adding ${value} would make the tree too deep to fit. Try another value.` };
    }
    return null;
  },
  random: (operation) => {
    for (;;) {
      const values = randomDistinct(randomInt(6, 12));
      if (treeProblem(values)) continue;
      const value = operation === "insert" ? missingValue(values) : Math.random() < 0.85 ? presentValue(values) : missingValue(values);
      if (operation === "insert" && treeDepth(buildTree([...values, value])) > MAX_TREE_DEPTH) continue;
      return { values, value, index: 0 };
    }
  },
});
