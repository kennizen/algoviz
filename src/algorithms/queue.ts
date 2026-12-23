import { identity } from "@/engine/trace";
import type { CodeLine } from "@/engine/types";
import { emptyScene, linkBetween, pointers, strip, type Scene, type SceneBox, type StructureFrame } from "./scene";
import type { Tone } from "./sort-frame";
import { missingValue, randomDistinct, randomInt, structure, type StructureInput } from "./structure";
import { traced, type Stopped } from "./traced";

/** The most values the picture starts with. Enqueue can add one more. */
export const MAX_NODES = 6;

// Every line that runs needs an id, so the page can highlight it.

const enqueue: CodeLine[] = [
  { text: "function enqueue(queue, value) {" },
  { id: "make", text: "  let node = { value: value, next: null };" },
  { id: "isEmpty", text: "  if (queue.tail === null) {" },
  { text: "    // The only node is the front as well." },
  { id: "first", text: "    queue.head = node;" },
  { text: "  } else {" },
  { id: "link", text: "    queue.tail.next = node;" },
  { text: "  }" },
  { id: "moveTail", text: "  queue.tail = node;" },
  { text: "}" },
];

const dequeue: CodeLine[] = [
  { text: "function dequeue(queue) {" },
  { id: "isEmpty", text: "  if (queue.head === null) {" },
  { id: "empty", text: "    return null;" },
  { text: "  }" },
  { id: "take", text: "  let value = queue.head.value;" },
  { id: "step", text: "  queue.head = queue.head.next;" },
  { id: "nowEmpty", text: "  if (queue.head === null) {" },
  { text: "    // The last node left, so there is no back." },
  { id: "clearTail", text: "    queue.tail = null;" },
  { text: "  }" },
  { id: "done", text: "  return value;" },
  { text: "}" },
];

const peek: CodeLine[] = [
  { text: "function peek(queue) {" },
  { id: "isEmpty", text: "  if (queue.head === null) {" },
  { id: "empty", text: "    return null;" },
  { text: "  }" },
  { id: "look", text: "  return queue.head.value;" },
  { text: "}" },
];

interface QueueNode {
  value: number;
  next: QueueNode | null;
}

interface Queue {
  head: QueueNode | null;
  tail: QueueNode | null;
}

interface Locals {
  queue?: Queue;
  node?: QueueNode;
  value?: number;
  $args?: [Queue, number?];
  [name: string]: unknown;
}

interface Context {
  /** Tones for nodes, by identity. */
  marks: Map<number, Tone>;
  result: string | null;
  /** The node dequeue took off the front. It drops out below, faded. */
  removed: QueueNode | null;
}

/** The queue as the listing takes it: a linked list, front first, with head and tail pointing at its two ends. */
export function makeQueue(values: number[]): Queue {
  let head: QueueNode | null = null;
  let tail: QueueNode | null = null;
  for (const value of values) {
    const node: QueueNode = { value, next: null };
    if (tail) tail.next = node;
    else head = node;
    tail = node;
  }
  return { head, tail };
}

const queueOf = (locals: Locals) => locals.queue ?? locals.$args![0];

function explainEnqueue({ id, before, after }: Stopped<Locals>, context: Context): string {
  const queue = queueOf(before);
  const value = before.value!;
  switch (id) {
    case "make":
      context.marks = new Map([[identity(after.node!), "current"]]);
      return `Make a new node holding ${value}. It points at nothing yet.`;
    case "isEmpty":
      if (queue.tail === null) return "tail is null: the queue is empty.";
      context.marks.set(identity(queue.tail), "compare");
      return `tail is ${queue.tail.value}, the node at the back.`;
    case "first":
      return "Point head at the new node. It is the front of the queue.";
    case "link":
      return `Point ${queue.tail!.value} at the new node, so ${value} joins the back of the line.`;
    case "moveTail":
      if (queue.tail) context.marks.delete(identity(queue.tail));
      context.marks.set(identity(before.node!), "found");
      return `Move tail on to ${value}. Enqueue never walks the list, so it takes one step however long the queue is.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainDequeue({ id, before, after }: Stopped<Locals>, context: Context): string {
  const queue = queueOf(before);
  switch (id) {
    case "isEmpty":
      if (queue.head === null) return "head is null: the queue is empty.";
      context.marks = new Map([[identity(queue.head), "compare"]]);
      return `head is ${queue.head.value}, the front of the queue.`;
    case "empty":
      context.result = "null";
      return "Return null. There is nothing to take.";
    case "take":
      context.marks.set(identity(queue.head!), "current");
      return `Keep ${queue.head!.value}, the value at the front.`;
    case "step": {
      const old = queue.head!;
      context.removed = old;
      context.marks.set(identity(old), "ruledOut");
      return old.next
        ? `Move head on to ${old.next.value}. Nothing points at ${old.value} from the front any more.`
        : `Move head on to null. ${old.value} was the only node.`;
    }
    case "nowEmpty":
      return queueOf(after).head === null
        ? `head is null, but tail still points at ${queue.tail!.value}, the node that just left.`
        : `head is ${queue.head!.value}, so the queue still has a front. tail stays where it is.`;
    case "clearTail":
      return "Set tail to null too. The queue is empty.";
    case "done":
      context.result = String(before.value);
      return `Return ${String(before.value)}. It was first in, so it is first out.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainPeek({ id, before }: Stopped<Locals>, context: Context): string {
  const queue = queueOf(before);
  switch (id) {
    case "isEmpty":
      if (queue.head === null) return "head is null: the queue is empty.";
      context.marks = new Map([[identity(queue.head), "compare"]]);
      return `head is ${queue.head.value}, so the queue is not empty.`;
    case "empty":
      context.result = "null";
      return "Return null. An empty queue has no front.";
    case "look":
      context.result = String(queue.head!.value);
      context.marks.set(identity(queue.head!), "found");
      return `Return ${queue.head!.value}, the value at the front. It stays in the queue.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

const STEP = 12.5;
const LEFT = 10;
const ROW = 20;
const BELOW = ROW + 14;
/** Seven nodes, with null and its arrow after the last. */
const WIDTH = 104;
/** The gap between a node and the next, edge to edge, so the arrow to null matches the arrows between nodes. */
const NODE_GAP = STEP - 8.5;

/**
 * The queue as a row of nodes, front on the left, with head and tail above its two ends.
 * A new node waits below the place it will take, and a node dequeue took drops out below the front.
 */
function drawQueue(queue: Queue, node: QueueNode | undefined, context: Context, label: string, value: number | null, returns: boolean): StructureFrame {
  const scene: Scene = emptyScene(WIDTH, 44);
  const boxes = new Map<number, SceneBox>();
  const add = (each: QueueNode, x: number, y: number, tone: Tone) => {
    const box: SceneBox = { key: String(identity(each)), x, y, w: 8.5, h: 7, text: String(each.value), tone: context.marks.get(identity(each)) ?? tone };
    boxes.set(identity(each), box);
    scene.boxes.push(box);
    return box;
  };
  // The node that left keeps the front place, so the rest stay where they are.
  let slot = context.removed ? 1 : 0;
  const row: { node: QueueNode; box: SceneBox }[] = [];
  for (let each = queue.head; each && !boxes.has(identity(each)); each = each.next) {
    row.push({ node: each, box: add(each, LEFT + slot * STEP, ROW, "active") });
    slot++;
  }
  if (node && !boxes.has(identity(node))) add(node, LEFT + slot * STEP, BELOW, "current");
  if (context.removed) add(context.removed, LEFT, BELOW, "ruledOut");

  for (const { node: each, box } of row) {
    if (each.next && boxes.has(identity(each.next))) {
      scene.links.push(linkBetween(`next ${box.key}`, box, boxes.get(identity(each.next))!, "idle"));
    } else if (!each.next) {
      // The last node points at null, one arrow along, like another node.
      const edge = box.x + box.w / 2;
      scene.links.push({ key: `null ${box.key}`, x1: edge + 0.6, y1: box.y, x2: edge + NODE_GAP - 0.6, y2: box.y, tone: "idle", arrow: true });
      scene.labels.push({ key: `null ${box.key}`, x: edge + NODE_GAP + 3.6, y: box.y, text: "null" });
    }
  }
  // The node that left still points on in memory, but nothing reaches it: its arrow fades, and is gone by the end.
  if (context.removed && context.removed.next && context.result === null) {
    const to = boxes.get(identity(context.removed.next));
    if (to) scene.links.push(linkBetween(`next ${identity(context.removed)}`, boxes.get(identity(context.removed))!, to, "skipped"));
  }
  if (row.length === 0) {
    const text = queue.tail ? "head is null" : "head and tail are null";
    scene.labels.push({ key: "empty", x: LEFT + (context.removed ? STEP : 0) + text.length * 0.9, y: ROW, text });
  }

  const marks: Parameters<typeof pointers>[1] = [];
  if (queue.head) marks.push({ name: "head", box: boxes.get(identity(queue.head)), side: "above", tone: "found" });
  if (queue.tail) marks.push({ name: "tail", box: boxes.get(identity(queue.tail)), side: ["above", "right"], tone: "compare" });
  if (node) marks.push({ name: "node", box: boxes.get(identity(node)), side: ["below", "right"], tone: "current" });
  pointers(scene, marks);

  const strips = [];
  if (value !== null) strips.push(strip(label, "the value", [value], "current"));
  if (returns) strips.push(strip("Returned", context.result === null ? "not yet" : "by the call", context.result === null ? [] : [context.result], "found"));
  return {
    scene,
    description: `Queue, front to back: ${row.map((each) => each.node.value).join(", ") || "empty"}.`,
    strips,
    count: { value: row.length, label: "in the queue" },
  };
}

const start = (): Context => ({ marks: new Map(), result: null, removed: null });

const enqueueRun = traced<Locals, Context, StructureInput, StructureFrame>(enqueue, {
  watch: ["queue", "value", "node"],
  deep: true,
  start,
  args: (input) => [makeQueue(input.values), input.value],
  finish: () => ({}),
  explain: explainEnqueue,
  draw: (after, context) => drawQueue(queueOf(after), after.node, context, "Adding", after.$args![1] ?? null, false),
});

const dequeueRun = traced<Locals, Context, StructureInput, StructureFrame>(dequeue, {
  watch: ["queue", "value"],
  deep: true,
  start,
  args: (input) => [makeQueue(input.values)],
  finish: () => ({}),
  explain: explainDequeue,
  draw: (after, context) => drawQueue(queueOf(after), undefined, context, "Taken", typeof after.value === "number" ? after.value : null, true),
});

const peekRun = traced<Locals, Context, StructureInput, StructureFrame>(peek, {
  watch: ["queue"],
  deep: true,
  start,
  args: (input) => [makeQueue(input.values)],
  finish: () => ({}),
  explain: explainPeek,
  draw: (after, context) => drawQueue(queueOf(after), undefined, context, "", null, true),
});

export const queue = structure({
  slug: "queue",
  name: "Queue",
  summary:
    "First in, first out, like a line at a till. Here it is a linked list that keeps a pointer to each end: enqueue hangs a new node off the tail, and dequeue moves the head on.",
  fact: { label: "Order", value: "First in, first out" },
  legend: [
    { tone: "active", label: "In the queue" },
    { tone: "compare", label: "Checked" },
    { tone: "current", label: "Changed now" },
    { tone: "found", label: "The answer" },
    { tone: "ruledOut", label: "Left the queue" },
  ],
  contents: {
    label: "Queue, front to back",
    hint: `Type up to ${MAX_NODES} whole numbers from 1 to 99, front first. They become the nodes, from head to tail.`,
    min: 0,
    max: MAX_NODES,
  },
  sample: { values: [12, 7, 31, 18], value: 40, index: 0 },
  operations: [
    {
      id: "enqueue",
      label: "Enqueue",
      verb: "Enqueue",
      fields: [{ name: "value", label: "Value" }],
      time: { best: "O(1)", worst: "O(1)" },
      variants: [{ id: "iterative", label: "Iterative", space: "O(1)", code: enqueue, run: enqueueRun }],
    },
    {
      id: "dequeue",
      label: "Dequeue",
      verb: "Dequeue",
      fields: [],
      time: { best: "O(1)", worst: "O(1)" },
      variants: [{ id: "iterative", label: "Iterative", space: "O(1)", code: dequeue, run: dequeueRun }],
    },
    {
      id: "peek",
      label: "Peek",
      verb: "Peek",
      fields: [],
      time: { best: "O(1)", worst: "O(1)" },
      variants: [{ id: "iterative", label: "Iterative", space: "O(1)", code: peek, run: peekRun }],
    },
  ],
  check: ({ value }, operation) => {
    if (operation === "enqueue" && (value < 1 || value > 99)) return { field: "value", message: "Enqueue a whole number from 1 to 99." };
    return null;
  },
  random: () => {
    const roll = Math.random();
    const count = roll < 0.1 ? 0 : roll < 0.2 ? 1 : randomInt(2, MAX_NODES);
    const values = randomDistinct(count);
    return { values, value: missingValue(values), index: 0 };
  },
});
