import { identity } from "@/engine/trace";
import type { CodeLine } from "@/engine/types";
import { emptyScene, linkBetween, pointers, strip, type Scene, type SceneBox, type StructureFrame } from "./scene";
import type { Tone } from "./sort-frame";
import { missingValue, presentValue, randomDistinct, randomInt, structure, type StructureInput } from "./structure";
import { traced, type Stopped } from "./traced";

/** The most nodes the list starts with. Insert can add one more. */
export const MAX_NODES = 6;

// Every line that runs needs an id, so the page can highlight it.

const insert: CodeLine[] = [
  { text: "function insertAt(list, index, value) {" },
  { id: "make", text: "  let node = { value: value, next: null };" },
  { id: "atHead", text: "  if (index === 0) {" },
  { id: "linkHead", text: "    node.next = list.head;" },
  { id: "newHead", text: "    list.head = node;" },
  { id: "doneHead", text: "    return true;" },
  { text: "  }" },
  { id: "startPrev", text: "  let prev = list.head;" },
  { id: "startI", text: "  let i = 0;" },
  { text: "  // Walk to the node just before index." },
  { id: "walk", text: "  while (prev !== null && i < index - 1) {" },
  { id: "step", text: "    prev = prev.next;" },
  { id: "count", text: "    i = i + 1;" },
  { text: "  }" },
  { id: "pastEnd", text: "  if (prev === null) return false;" },
  { id: "linkNext", text: "  node.next = prev.next;" },
  { id: "linkPrev", text: "  prev.next = node;" },
  { id: "done", text: "  return true;" },
  { text: "}" },
];

const remove: CodeLine[] = [
  { text: "function remove(list, value) {" },
  { id: "empty", text: "  if (list.head === null) return false;" },
  { id: "isHead", text: "  if (list.head.value === value) {" },
  { id: "dropHead", text: "    list.head = list.head.next;" },
  { id: "doneHead", text: "    return true;" },
  { text: "  }" },
  { id: "startPrev", text: "  let prev = list.head;" },
  { id: "walk", text: "  while (prev.next !== null) {" },
  { id: "check", text: "    if (prev.next.value === value) {" },
  { text: "      // Skip over it: prev now points past it." },
  { id: "unlink", text: "      prev.next = prev.next.next;" },
  { id: "done", text: "      return true;" },
  { text: "    }" },
  { id: "step", text: "    prev = prev.next;" },
  { text: "  }" },
  { id: "missing", text: "  return false;" },
  { text: "}" },
];

const searchIterative: CodeLine[] = [
  { text: "function search(list, value) {" },
  { id: "start", text: "  let node = list.head;" },
  { id: "loop", text: "  while (node !== null) {" },
  { id: "check", text: "    if (node.value === value) return node;" },
  { id: "step", text: "    node = node.next;" },
  { text: "  }" },
  { id: "missing", text: "  return null;" },
  { text: "}" },
];

const searchRecursive: CodeLine[] = [
  { text: "function search(node, value) {" },
  { id: "end", text: "  if (node === null) return null;" },
  { id: "check", text: "  if (node.value === value) return node;" },
  { text: "  // Not this one: search the rest of the list." },
  { id: "recurse", text: "  return search(node.next, value);" },
  { text: "}" },
];

const reverseIterative: CodeLine[] = [
  { text: "function reverse(list) {" },
  { id: "startPrev", text: "  let prev = null;" },
  { id: "startNode", text: "  let node = list.head;" },
  { id: "loop", text: "  while (node !== null) {" },
  { id: "keep", text: "    let next = node.next;" },
  { text: "    // Turn this node's arrow round." },
  { id: "flip", text: "    node.next = prev;" },
  { id: "movePrev", text: "    prev = node;" },
  { id: "moveNode", text: "    node = next;" },
  { text: "  }" },
  { id: "newHead", text: "  list.head = prev;" },
  { text: "}" },
];

const reverseRecursive: CodeLine[] = [
  { text: "function reverse(node) {" },
  { id: "base", text: "  if (node === null || node.next === null) {" },
  { text: "    // The last node is the head of the reversed list." },
  { id: "last", text: "    return node;" },
  { text: "  }" },
  { id: "recurse", text: "  let head = reverse(node.next);" },
  { text: "  // The rest is reversed. Hang node after its end." },
  { id: "flip", text: "  node.next.next = node;" },
  { id: "cut", text: "  node.next = null;" },
  { id: "back", text: "  return head;" },
  { text: "}" },
];

interface ListNode {
  value: number;
  next: ListNode | null;
}

interface List {
  head: ListNode | null;
}

interface Locals {
  list?: List;
  value?: number;
  index?: number;
  node?: ListNode | null;
  prev?: ListNode | null;
  next?: ListNode | null;
  head?: ListNode | null;
  i?: number;
  $args?: unknown[];
  $returned?: unknown;
  [name: string]: unknown;
}

interface Context {
  /** Nodes to mark, by identity. */
  marks: Map<number, Tone>;
  result: string | null;
  /** A node taken out of the list, drawn below it until the end. */
  removed: ListNode | null;
  /** Recursive versions: the node each open call is on, by identity. -1 is a call on null. */
  calls: number[];
  /** Nodes looked at. */
  visited: number;
}

/** The list as the listing takes it, with nodes in the order typed. */
export function makeList(values: number[]): List {
  let head: ListNode | null = null;
  for (let n = values.length - 1; n >= 0; n--) head = { value: values[n], next: head };
  return { head };
}

const idOf = (node: ListNode | null | undefined) => (node ? identity(node) : -1);

/** Follows the calls the way a debugger's call stack does: a new node is a new call, an older one means calls returned. */
function followCalls(context: Context, node: ListNode | null | undefined) {
  if (node === undefined) {
    context.calls = [];
    return;
  }
  const key = idOf(node);
  const at = context.calls.lastIndexOf(key);
  context.calls = at >= 0 ? context.calls.slice(0, at + 1) : [...context.calls, key];
}

const valueOf = (node: ListNode | null | undefined) => (node ? String(node.value) : "null");

function explainInsert({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { index = 0, value = 0, prev, node, i = 0 } = before;
  const list = (before.list ?? before.$args![0]) as List;
  switch (id) {
    case "make":
      context.marks = new Map([[idOf(after.node), "current"]]);
      return `Make a new node holding ${value}. It points at nothing yet.`;
    case "atHead":
      return index === 0 ? "Index 0 means the new node becomes the head." : `Index ${index} is past the head, so first find the node before that place.`;
    case "linkHead":
      return list.head ? `Point the new node at the old head, ${list.head.value}.` : "Point the new node at the old head, which is null: the list was empty.";
    case "newHead":
      return `head now points at ${value}. Nothing else had to move.`;
    case "doneHead":
      context.result = "true";
      context.marks.set(idOf(node), "found");
      return `Return true. Adding at the head takes the same few steps however long the list is.`;
    case "startPrev":
      if (list.head) context.marks.set(identity(list.head), "compare");
      return list.head ? `Start prev at the head, ${list.head.value}.` : "Start prev at the head, which is null: the list is empty.";
    case "startI":
      return "i counts the nodes walked past. prev is at place 0.";
    case "walk":
      if (prev !== null && prev !== undefined && i < index - 1) return `prev is at place ${i}, but the new node goes after place ${index - 1}. Keep walking.`;
      if (prev === null || prev === undefined) return `prev ran off the end at place ${i}. The list is too short for index ${index}.`;
      return `prev is at place ${i}, just before index ${index}. Stop here.`;
    case "step":
      context.visited++;
      if (prev) context.marks.delete(identity(prev));
      if (after.prev) context.marks.set(identity(after.prev), "compare");
      return `Move prev on to ${valueOf(after.prev)}.`;
    case "count":
      return `i is now ${i + 1}.`;
    case "pastEnd":
      if (prev === null) {
        context.result = "false";
        return `Return false: there is no place ${index} to insert at.`;
      }
      return `prev is ${prev!.value}, so the new node goes right after it.`;
    case "linkNext":
      return prev!.next ? `First point the new node at ${prev!.next.value}, the node after prev. Nothing is lost yet.` : "First point the new node at what follows prev, which is null: it will be the last node.";
    case "linkPrev":
      return `Now point prev at the new node. ${prev!.value} → ${value}${prev!.next ? ` → ${prev!.next.value}` : ""}.`;
    case "done":
      context.result = "true";
      context.marks = new Map([[idOf(node), "found"]]);
      return `Return true. Only two arrows changed, but finding the place took ${index - 1} step${index - 1 === 1 ? "" : "s"} along the list.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainRemove({ id, before }: Stopped<Locals>, context: Context): string {
  const value = before.value!;
  const list = (before.list ?? before.$args![0]) as List;
  const { prev } = before;
  switch (id) {
    case "empty":
      if (!list.head) {
        context.result = "false";
        return "The list is empty. Return false: there is nothing to delete.";
      }
      return "The list is not empty.";
    case "isHead":
      context.visited++;
      context.marks = new Map([[identity(list.head!), "compare"]]);
      return list.head!.value === value ? `The head holds ${value}: delete the head.` : `The head holds ${list.head!.value}, not ${value}.`;
    case "dropHead":
      context.removed = list.head;
      return list.head!.next ? `Point head at the second node, ${list.head!.next.value}. The old head drops out.` : "Point head at null. The list is now empty.";
    case "doneHead":
      context.result = "true";
      return "Return true. Deleting the head takes one step.";
    case "startPrev":
      context.marks = new Map([[identity(list.head!), "current"]]);
      return `Start prev at the head. prev stays one node behind, so it can point past the node to delete.`;
    case "walk":
      if (prev!.next === null) return `${prev!.value} is the last node. ${value} was not found.`;
      context.marks.set(identity(prev!.next), "compare");
      return `Look at the node after prev, ${prev!.next.value}.`;
    case "check":
      context.visited++;
      return prev!.next!.value === value ? `${prev!.next!.value} is ${value}. Delete it.` : `${prev!.next!.value} is not ${value}.`;
    case "unlink":
      context.removed = prev!.next;
      context.marks.set(identity(prev!.next!), "ruledOut");
      return prev!.next!.next ? `Point ${prev!.value} straight at ${prev!.next!.next.value}. Nothing points at ${value} any more.` : `Point ${prev!.value} at null. ${value} was the last node, and nothing points at it now.`;
    case "done":
      context.result = "true";
      return `Return true. The arrow skipped one node, and no value had to move.`;
    case "step":
      context.marks.delete(identity(prev!));
      context.marks.set(identity(prev!.next!), "current");
      return `Move prev on to ${prev!.next!.value}.`;
    case "missing":
      context.result = "false";
      return `Return false: ${value} is not in the list.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainSearchIterative({ id, before, after }: Stopped<Locals>, context: Context): string {
  const value = before.value!;
  const { node } = before;
  switch (id) {
    case "start":
      return after.node ? `Start at the head, ${after.node.value}.` : "Start at the head, which is null: the list is empty.";
    case "loop":
      if (!node) return `node is null: the walk went off the end.`;
      context.marks.set(identity(node), "compare");
      return `node is ${node.value}.`;
    case "check":
      context.visited++;
      if (node!.value === value) {
        context.marks.set(identity(node!), "found");
        context.result = `node ${value}`;
        return `${node!.value} is ${value}. Return this node.`;
      }
      return `${node!.value} is not ${value}.`;
    case "step":
      context.marks.set(identity(node!), "ruledOut");
      return `Follow the arrow to ${valueOf(node!.next)}.`;
    case "missing":
      context.result = "null";
      return `Return null: ${value} is not in the list. Every node was looked at.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainSearchRecursive({ id, before, after }: Stopped<Locals>, context: Context): string {
  const value = before.value!;
  const { node } = before;
  followCalls(context, after.node);
  switch (id) {
    case "end":
      if (node === null) {
        context.result = "null";
        return `This call got null: the end of the list. Return null, and every call before it returns null too.`;
      }
      context.marks.set(identity(node!), "compare");
      return `A call on ${node!.value}.`;
    case "check":
      context.visited++;
      if (node!.value === value) {
        context.marks.set(identity(node!), "found");
        context.result = `node ${value}`;
        return `${node!.value} is ${value}. Return this node, back up through every call.`;
      }
      return `${node!.value} is not ${value}.`;
    case "recurse":
      context.marks.set(identity(node!), "ruledOut");
      return `Call search on the rest of the list, from ${valueOf(node!.next)}. Whatever it finds is returned as it is.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainReverseIterative({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { prev, node, next } = before;
  switch (id) {
    case "startPrev":
      return "prev starts at null. The first node will point at it, so it becomes the end.";
    case "startNode":
      return after.node ? `node starts at the head, ${after.node.value}.` : "node starts at the head, which is null: the list is empty.";
    case "loop":
      if (!node) return "node is null: every arrow has been turned round.";
      context.marks = new Map([[identity(node), "current"]]);
      if (prev) context.marks.set(identity(prev), "found");
      context.visited++;
      return `node is ${node.value}.`;
    case "keep":
      return node!.next ? `Remember the next node, ${node!.next.value}, before its arrow is lost.` : "Remember the next node, which is null.";
    case "flip":
      return prev ? `Point ${node!.value} back at ${prev.value}.` : `Point ${node!.value} at null: it will be the last node.`;
    case "movePrev":
      return `prev moves on to ${node!.value}. Everything up to here is reversed.`;
    case "moveNode":
      return next ? `node moves on to ${next.value}, the node remembered before.` : "node moves on to null.";
    case "newHead":
      context.marks = new Map();
      context.result = "done";
      return prev ? `head now points at ${prev.value}, which was the last node. The list runs backwards.` : "head stays null: the list is empty.";
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainReverseRecursive({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { node, head } = before;
  followCalls(context, after.node);
  switch (id) {
    case "base":
      context.visited++;
      if (node) context.marks.set(identity(node), "current");
      if (!node) return "This call got null: the list is empty.";
      return node.next === null ? `${node.value} has no next node: it is the last.` : `${node.value} has a next node, ${node.next.value}.`;
    case "last":
      context.result = valueOf(node);
      if (node) context.marks.set(identity(node), "found");
      return node ? `Return ${node.value}. It will be the head of the reversed list.` : "Return null.";
    case "recurse":
      context.marks.set(identity(node!), "compare");
      return `First reverse everything after ${node!.value}, from ${node!.next!.value}. This call waits.`;
    case "flip":
      context.marks.set(identity(node!), "current");
      return `Back in the call on ${node!.value}. Its next node, ${node!.next!.value}, is now the end of the reversed part. Point it back at ${node!.value}.`;
    case "cut":
      return `Point ${node!.value} at null, so it is the new end, and the two no longer point at each other.`;
    case "back":
      context.marks.set(identity(node!), "found");
      return `Return the head, ${valueOf(head)}, to the call before.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

const STEP = 12.5;
// Room on the left for null and its arrow once the list has been turned round.
const LEFT = 16;
/** The width of the picture: seven nodes, with null and its arrow at either end. */
const WIDTH = 108;
/** The gap between a node and the next, edge to edge, so the arrow to null matches the arrows between nodes. */
const NODE_GAP = STEP - 8.5;
const ROW = 24;
const BELOW = ROW + 15;

/**
 * Draws the list. `walk` places nodes in list order from the head, so a new node slides into its place.
 * `fixed` keeps every node where it started, for reversing, so only the arrows turn round.
 */
function drawList(
  first: ListNode | null,
  locals: Record<string, ListNode | null | undefined>,
  context: Context,
  mode: "walk" | "fixed",
  hint: { floatSlot?: number; label: string; value: number | null; headName: string | null },
): StructureFrame {
  const scene: Scene = emptyScene(WIDTH, 50);
  // Every node anything can reach, by identity.
  const all = new Map<number, ListNode>();
  const reach = (node: ListNode | null | undefined) => {
    while (node && !all.has(identity(node))) {
      all.set(identity(node), node);
      node = node.next;
    }
  };
  reach(first);
  for (const node of Object.values(locals)) reach(node);
  if (context.removed) reach(context.removed);

  const places = new Map<number, { x: number; y: number }>();
  if (mode === "fixed") {
    // Identities count up along the list as it was typed, so this is the starting order.
    [...all.keys()].sort((a, b) => a - b).forEach((key, slot) => places.set(key, { x: LEFT + slot * STEP, y: ROW }));
  } else {
    const seen = new Set<number>();
    let slot = 0;
    for (let node = first; node && !seen.has(identity(node)); node = node.next) {
      seen.add(identity(node));
      places.set(identity(node), { x: LEFT + slot * STEP, y: ROW });
      slot++;
    }
    // Nodes off the list: the new node waits below its place, a removed one drops below where it was.
    for (const [key, node] of all) {
      if (places.has(key)) continue;
      const target = node.next ? places.get(identity(node.next)) : undefined;
      const x = target ? target.x - STEP / 2 : LEFT + (hint.floatSlot ?? slot) * STEP - STEP / 2;
      places.set(key, { x: Math.max(LEFT, x), y: BELOW });
    }
  }

  const boxes = new Map<number, SceneBox>();
  for (const [key, node] of all) {
    const box: SceneBox = {
      key: String(key),
      ...places.get(key)!,
      w: 8.5,
      h: 7,
      text: String(node.value),
      tone: context.marks.get(key) ?? (context.removed && identity(context.removed) === key ? "ruledOut" : "active"),
    };
    boxes.set(key, box);
    scene.boxes.push(box);
  }
  for (const [key, node] of all) {
    const from = boxes.get(key)!;
    const removed = context.removed !== null && identity(context.removed) === key;
    // A deleted node still points on in memory, but nothing reaches it: its arrow fades as it is cut out, and is gone by the end.
    if (removed && context.result !== null) continue;
    if (node.next) {
      const to = boxes.get(identity(node.next))!;
      const link = linkBetween(`next ${key}`, from, to, removed ? "skipped" : "idle");
      // Two nodes pointing at each other, for a moment while reversing: draw the two arrows apart.
      if (node.next.next === node) {
        const shift = key < identity(node.next) ? -1.4 : 1.4;
        link.y1 += shift;
        link.y2 += shift;
      }
      scene.links.push(link);
    } else if (from.y === ROW) {
      // null goes on the side no arrow comes in from: the left once the list has been turned round.
      const fromRight = [...all.values()].some((other) => other.next === node && boxes.get(identity(other))!.x > from.x);
      // null sits one arrow away from the node, like another node, with the arrow pointing at it.
      const sign = fromRight ? -1 : 1;
      const edge = from.x + sign * (from.w / 2);
      const x = edge + sign * (NODE_GAP + 3.6);
      scene.links.push({ key: `null ${key}`, x1: edge + sign * 0.6, y1: from.y, x2: edge + sign * (NODE_GAP - 0.6), y2: from.y, tone: "idle", arrow: true });
      scene.labels.push({ key: `null ${key}`, x, y: from.y, text: "null" });
    }
  }

  const marks: Parameters<typeof pointers>[1] = [];
  if (hint.headName && first) marks.push({ name: hint.headName, box: boxes.get(identity(first)), side: "above", tone: "found" });
  for (const [name, node] of Object.entries(locals)) {
    if (node) marks.push({ name, box: boxes.get(identity(node)), side: "below", tone: "current" });
  }
  pointers(scene, marks);

  const strips = [];
  if (hint.value !== null) strips.push(strip(hint.label, "the value", [hint.value], "current"));
  strips.push(strip("Returned", context.result === null ? "not yet" : "by the call", context.result === null ? [] : [context.result], "found"));

  const order: number[] = [];
  const seen = new Set<ListNode>();
  for (let node = first; node && !seen.has(node); node = node.next) {
    seen.add(node);
    order.push(node.value);
  }
  return {
    scene,
    description: `Linked list from the head: ${order.join(" → ") || "empty"}.`,
    strips,
    count: { value: context.visited, label: "nodes looked at" },
  };
}

const start = (): Context => ({ marks: new Map(), result: null, removed: null, calls: [], visited: 0 });
const listArgs = (input: StructureInput) => [makeList(input.values), input.value];
const headOf = (after: Locals) => ((after.list ?? after.$args![0]) as List).head;

/** In a recursive version, the head the page draws from: the first argument, until the call returns a new one. */
function firstNode(after: Locals): ListNode | null {
  if ("$returned" in after) return (after.$returned as ListNode | null) ?? null;
  return (after.$args![0] as ListNode | null) ?? null;
}

export const linkedList = structure({
  slug: "linked-list",
  name: "Linked list",
  summary:
    "Each node holds a value and an arrow to the next node. Adding or removing a node only changes arrows, but reaching a place means walking from the head.",
  fact: { label: "Reach a place", value: "Walk from the head" },
  legend: [
    { tone: "active", label: "Node" },
    { tone: "compare", label: "Looked at" },
    { tone: "current", label: "Changed now" },
    { tone: "found", label: "The answer" },
  ],
  contents: {
    label: "Values, head first",
    hint: `Type up to ${MAX_NODES} whole numbers from 1 to 99. They become the nodes, in order, from the head.`,
    min: 1,
    max: MAX_NODES,
  },
  sample: { values: [12, 45, 7, 23, 38], value: 30, index: 2 },
  operations: [
    {
      id: "insert",
      label: "Insert",
      verb: "Insert",
      fields: [
        { name: "value", label: "Value" },
        { name: "index", label: "At index" },
      ],
      time: { best: "O(1)", worst: "O(n)" },
      adapt: (input) => ({ ...input, value: missingValue(input.values), index: Math.min(2, input.values.length) }),
      variants: [
        {
          id: "iterative",
          label: "Iterative",
          space: "O(1)",
          code: insert,
          run: traced<Locals, Context, StructureInput, StructureFrame>(insert, {
            watch: ["list", "index", "value", "node", "prev", "i"],
            deep: true,
            start,
            args: (input) => [makeList(input.values), input.index, input.value],
            finish: () => ({}),
            explain: explainInsert,
            draw: (after, context) =>
              drawList(headOf(after), { node: after.node, prev: after.prev }, context, "walk", {
                floatSlot: after.$args![1] as number,
                label: "Inserting",
                value: after.$args![2] as number,
                headName: "head",
              }),
          }),
        },
      ],
    },
    {
      id: "delete",
      label: "Delete",
      verb: "Delete",
      fields: [{ name: "value", label: "Value" }],
      time: { best: "O(1)", worst: "O(n)" },
      adapt: (input) => ({ ...input, value: input.values[Math.floor(input.values.length / 2)] }),
      variants: [
        {
          id: "iterative",
          label: "Iterative",
          space: "O(1)",
          code: remove,
          run: traced<Locals, Context, StructureInput, StructureFrame>(remove, {
            watch: ["list", "value", "prev"],
            deep: true,
            start,
            args: listArgs,
            finish: () => ({}),
            explain: explainRemove,
            draw: (after, context) =>
              drawList(headOf(after), { prev: after.prev }, context, "walk", { label: "Deleting", value: after.$args![1] as number, headName: "head" }),
          }),
        },
      ],
    },
    {
      id: "search",
      label: "Search",
      verb: "Search",
      fields: [{ name: "value", label: "Value" }],
      time: { best: "O(1)", worst: "O(n)" },
      adapt: (input) => ({ ...input, value: input.values[input.values.length - 2] ?? input.values[0] }),
      variants: [
        {
          id: "iterative",
          label: "Iterative",
          space: "O(1)",
          code: searchIterative,
          run: traced<Locals, Context, StructureInput, StructureFrame>(searchIterative, {
            watch: ["list", "value", "node"],
            deep: true,
            start,
            args: listArgs,
            finish: () => ({}),
            explain: explainSearchIterative,
            draw: (after, context) =>
              drawList(headOf(after), { node: after.node }, context, "walk", { label: "Looking for", value: after.$args![1] as number, headName: "head" }),
          }),
        },
        {
          id: "recursive",
          label: "Recursive",
          // One call for each node walked past.
          space: "O(n)",
          code: searchRecursive,
          run: traced<Locals, Context, StructureInput, StructureFrame>(searchRecursive, {
            watch: ["value", "node"],
            deep: true,
            start,
            args: (input) => [makeList(input.values).head, input.value],
            finish: () => ({}),
            explain: explainSearchRecursive,
            draw: (after, context) =>
              drawList((after.$args![0] as ListNode | null) ?? null, { node: after.node }, context, "walk", {
                label: "Looking for",
                value: after.$args![1] as number,
                headName: "head",
              }),
          }),
        },
      ],
    },
    {
      id: "reverse",
      label: "Reverse",
      verb: "Reverse",
      fields: [],
      time: { best: "O(n)", worst: "O(n)" },
      variants: [
        {
          id: "iterative",
          label: "Iterative",
          space: "O(1)",
          code: reverseIterative,
          run: traced<Locals, Context, StructureInput, StructureFrame>(reverseIterative, {
            watch: ["list", "prev", "node", "next"],
            deep: true,
            start,
            args: (input) => [makeList(input.values)],
            finish: () => ({}),
            explain: explainReverseIterative,
            draw: (after, context) =>
              drawList(headOf(after), { prev: after.prev, node: after.node, next: after.next }, context, "fixed", {
                label: "",
                value: null,
                headName: "head",
              }),
          }),
        },
        {
          id: "recursive",
          label: "Recursive",
          // One call for each node.
          space: "O(n)",
          code: reverseRecursive,
          run: traced<Locals, Context, StructureInput, StructureFrame>(reverseRecursive, {
            watch: ["node", "head"],
            deep: true,
            start,
            args: (input) => [makeList(input.values).head],
            finish: () => ({}),
            explain: explainReverseRecursive,
            draw: (after, context) =>
              drawList(firstNode(after), { node: after.node, head: after.head }, context, "fixed", {
                label: "",
                value: null,
                headName: "$returned" in after ? "head" : null,
              }),
          }),
        },
      ],
    },
  ],
  check: ({ value, index, values }, operation) => {
    if (operation !== "reverse" && (value < 1 || value > 99)) return { field: "value", message: "Use a whole number from 1 to 99." };
    if (operation === "insert" && values.length >= MAX_NODES + 1) return { field: "values", message: `Insert needs room: use at most ${MAX_NODES} values.` };
    if (operation === "insert" && index > MAX_NODES) return { field: "index", message: `Use an index from 0 to ${MAX_NODES}. One past the end shows what happens.` };
    return null;
  },
  random: (operation) => {
    const values = randomDistinct(randomInt(3, MAX_NODES));
    const value = operation === "insert" ? missingValue(values) : Math.random() < 0.8 ? presentValue(values) : missingValue(values);
    return { values, value, index: randomInt(0, values.length) };
  },
});
