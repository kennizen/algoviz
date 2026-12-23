import type { CodeLine } from "@/engine/types";
import { cells, emptyScene, pointers, strip, type Scene, type StructureFrame } from "./scene";
import type { Tone } from "./sort-frame";
import { missingValue, randomDistinct, randomInt, structure, type StructureInput } from "./structure";
import { traced, type Stopped } from "./traced";

/** The stack's array has this many places. Push on a full stack shows an overflow. */
export const CAPACITY = 8;

// Every line that runs needs an id, so the page can highlight it.

const push: CodeLine[] = [
  { text: "function push(stack, value) {" },
  { id: "isFull", text: "  if (stack.size === stack.items.length) {" },
  { text: "    // Every place is taken: the stack overflows." },
  { id: "overflow", text: "    return false;" },
  { text: "  }" },
  { id: "place", text: "  stack.items[stack.size] = value;" },
  { id: "grow", text: "  stack.size = stack.size + 1;" },
  { id: "done", text: "  return true;" },
  { text: "}" },
];

const pop: CodeLine[] = [
  { text: "function pop(stack) {" },
  { id: "isEmpty", text: "  if (stack.size === 0) {" },
  { text: "    // Nothing to take: the stack underflows." },
  { id: "underflow", text: "    return null;" },
  { text: "  }" },
  { id: "shrink", text: "  stack.size = stack.size - 1;" },
  { id: "take", text: "  let value = stack.items[stack.size];" },
  { id: "clear", text: "  stack.items[stack.size] = null;" },
  { id: "done", text: "  return value;" },
  { text: "}" },
];

const peek: CodeLine[] = [
  { text: "function peek(stack) {" },
  { id: "isEmpty", text: "  if (stack.size === 0) {" },
  { id: "nothing", text: "    return null;" },
  { text: "  }" },
  { text: "  // The top is the last place in use." },
  { id: "look", text: "  return stack.items[stack.size - 1];" },
  { text: "}" },
];

interface Stack {
  items: (number | null)[];
  size: number;
}

/** The listing's variables, as deep snapshots. Any of them can be out of scope or not set yet. */
interface Locals {
  stack?: Stack;
  value?: number | null;
  $args?: [Stack, number?];
  $returned?: unknown;
  [name: string]: unknown;
}

interface Context {
  /** The index in play, and how it is marked. */
  focus: number | null;
  tone: Tone;
  /** What the operation gave back, once it returns. */
  result: string | null;
}

/** The stack as the listing takes it: an array with room for CAPACITY values, and how many are in use. */
export function makeStack(values: number[]): Stack {
  const items: (number | null)[] = [];
  for (let index = 0; index < CAPACITY; index++) items.push(index < values.length ? values[index] : null);
  return { items, size: values.length };
}

const stackOf = (locals: Locals) => locals.stack ?? locals.$args![0];

function explainPush({ id, before }: Stopped<Locals>, context: Context): string {
  const stack = stackOf(before);
  const value = before.value!;
  switch (id) {
    case "isFull":
      context.focus = stack.size < CAPACITY ? stack.size : null;
      context.tone = "compare";
      return stack.size === CAPACITY
        ? `size is ${stack.size}, and the array has ${CAPACITY} places. Every place is taken.`
        : `size is ${stack.size} of ${CAPACITY} places, so there is room. The next free place is ${stack.size}.`;
    case "overflow":
      context.result = "false";
      return `Return false. There is no room for ${value}: this is a stack overflow.`;
    case "place":
      context.focus = stack.size;
      context.tone = "current";
      return `Put ${value} in place ${stack.size}, just above the top.`;
    case "grow":
      return `size goes up to ${stack.size + 1}. ${value} is the new top.`;
    case "done":
      context.result = "true";
      context.tone = "found";
      return `Return true. ${value} is on top, so it is the first one pop will take.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainPop({ id, before, after }: Stopped<Locals>, context: Context): string {
  const stack = stackOf(before);
  switch (id) {
    case "isEmpty":
      context.focus = stack.size > 0 ? stack.size - 1 : null;
      context.tone = "compare";
      return stack.size === 0 ? "size is 0: the stack is empty." : `size is ${stack.size}, so there is a value on top, at place ${stack.size - 1}.`;
    case "underflow":
      context.result = "null";
      return "Return null. There is nothing to pop: this is a stack underflow.";
    case "shrink":
      context.focus = stack.size - 1;
      return `size goes down to ${stack.size - 1}. Place ${stack.size - 1} is no longer part of the stack.`;
    case "take":
      context.tone = "current";
      return `Keep the value in place ${stack.size}, which is ${String(after.value)}.`;
    case "clear":
      context.tone = "current";
      return `Empty place ${stack.size}. It is free for the next push.`;
    case "done":
      context.result = String(before.value);
      context.focus = null;
      return `Return ${String(before.value)}. It was the last value pushed, so it is the first one out.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainPeek({ id, before }: Stopped<Locals>, context: Context): string {
  const stack = stackOf(before);
  switch (id) {
    case "isEmpty":
      context.focus = stack.size > 0 ? stack.size - 1 : null;
      context.tone = "compare";
      return stack.size === 0 ? "size is 0: the stack is empty." : `size is ${stack.size}, so the stack is not empty.`;
    case "nothing":
      context.result = "null";
      return "Return null. An empty stack has no top to look at.";
    case "look": {
      const top = stack.items[stack.size - 1];
      context.result = String(top);
      context.tone = "found";
      return `The top is place ${stack.size - 1}. Return ${top}, and leave it on the stack.`;
    }
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

const CELL_W = 16;
const CELL_H = 6;
const BOTTOM = 61;

/** The array stands up, place 0 at the bottom, so the top of the stack is at the top of the picture. */
function drawStack(stack: Stack, context: Context, label: string, value: number | null): StructureFrame {
  const scene: Scene = emptyScene(100, 66);
  const at = (index: number) => ({ x: 50, y: BOTTOM - index * (CELL_H + 1.2) });
  const boxes = cells({
    prefix: "place",
    count: CAPACITY,
    at,
    w: CELL_W,
    h: CELL_H,
    text: (index) => (stack.items[index] === null ? null : String(stack.items[index])),
    tone: (index) => (index === context.focus ? context.tone : index < stack.size ? "active" : "idle"),
  });
  scene.boxes.push(...boxes);
  for (let index = 0; index < CAPACITY; index++) {
    scene.labels.push({ key: `index ${index}`, x: 50 - CELL_W / 2 - 3, y: at(index).y, text: String(index) });
  }
  // size is a count, not a place, so it is a badge beside the stack rather than an arrow.
  // An arrow would point past the last place once the stack is full.
  const full = stack.size === CAPACITY;
  scene.boxes.push({
    key: "size",
    x: 18,
    y: at(CAPACITY - 1).y,
    w: 22,
    h: CELL_H,
    text: `size ${stack.size} of ${CAPACITY}`,
    tone: full ? "pivot" : "compare",
    caption: stack.size === 0 ? "empty" : undefined,
  });
  if (stack.size > 0) pointers(scene, [{ name: "top", box: boxes[stack.size - 1], side: "right", tone: "current" }]);

  const strips = [];
  if (value !== null) strips.push(strip(label, "the value", [value], "current"));
  strips.push(strip("Returned", context.result === null ? "not yet" : "by the call", context.result === null ? [] : [context.result], "found"));
  return {
    scene,
    description: `Stack, bottom to top: ${stack.items.slice(0, stack.size).join(", ") || "empty"}. size is ${stack.size}.`,
    strips,
    count: { value: stack.size, label: "in the stack" },
  };
}

const start = (): Context => ({ focus: null, tone: "compare", result: null });

const pushRun = traced<Locals, Context, StructureInput, StructureFrame>(push, {
  watch: ["stack", "value"],
  deep: true,
  start,
  args: (input) => [makeStack(input.values), input.value],
  finish: () => ({}),
  explain: explainPush,
  draw: (after, context) => drawStack(stackOf(after), context, "Pushing", after.$args![1] ?? null),
});

const popRun = traced<Locals, Context, StructureInput, StructureFrame>(pop, {
  watch: ["stack", "value"],
  deep: true,
  start,
  args: (input) => [makeStack(input.values)],
  finish: () => ({}),
  explain: explainPop,
  draw: (after, context) => drawStack(stackOf(after), context, "Taken", typeof after.value === "number" ? after.value : null),
});

const peekRun = traced<Locals, Context, StructureInput, StructureFrame>(peek, {
  watch: ["stack"],
  deep: true,
  start,
  args: (input) => [makeStack(input.values)],
  finish: () => ({}),
  explain: explainPeek,
  draw: (after, context) => drawStack(stackOf(after), context, "", null),
});

export const stack = structure({
  slug: "stack",
  name: "Stack",
  summary:
    "Last in, first out, like a pile of plates. Push puts a value on top and pop takes the top one off. Here the stack is an array and a count of the places in use.",
  fact: { label: "Order", value: "Last in, first out" },
  legend: [
    { tone: "active", label: "In the stack" },
    { tone: "compare", label: "Checked" },
    { tone: "current", label: "Changed now" },
    { tone: "found", label: "The answer" },
  ],
  contents: {
    label: "Stack, bottom to top",
    hint: `Type up to ${CAPACITY} whole numbers from 1 to 99, bottom first. The array has ${CAPACITY} places, so a full stack shows what happens when push has no room.`,
    min: 0,
    max: CAPACITY,
  },
  sample: { values: [14, 27, 8, 35], value: 42, index: 0 },
  operations: [
    {
      id: "push",
      label: "Push",
      verb: "Push",
      fields: [{ name: "value", label: "Value" }],
      time: { best: "O(1)", worst: "O(1)" },
      variants: [{ id: "iterative", label: "Iterative", space: "O(1)", code: push, run: pushRun }],
    },
    {
      id: "pop",
      label: "Pop",
      verb: "Pop",
      fields: [],
      time: { best: "O(1)", worst: "O(1)" },
      variants: [{ id: "iterative", label: "Iterative", space: "O(1)", code: pop, run: popRun }],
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
  check: ({ value }, operation) =>
    operation === "push" && (value < 1 || value > 99) ? { field: "value", message: "Push a whole number from 1 to 99." } : null,
  random: () => {
    // Now and then full or empty, to show an overflow or an underflow.
    const roll = Math.random();
    const count = roll < 0.1 ? 0 : roll < 0.2 ? CAPACITY : randomInt(1, CAPACITY - 1);
    const values = randomDistinct(count);
    return { values, value: missingValue(values), index: 0 };
  },
});
