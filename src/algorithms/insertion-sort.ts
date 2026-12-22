import type { CodeLine } from "@/engine/types";
import type { Bar, Item, SortAlgorithm, SortFrame, Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

const iterative: CodeLine[] = [
  { text: "function insertionSort(list) {" },
  { id: "pass", text: "  for (let i = 1; i < list.length; i++) {" },
  { id: "pick", text: "    const current = list[i];" },
  { id: "startJ", text: "    let j = i - 1;" },
  { text: "" },
  { text: "    // Shift bigger values right, to open a gap." },
  { id: "scan", text: "    while (j >= 0 && list[j] > current) {" },
  { id: "shift", text: "      list[j + 1] = list[j];" },
  { id: "nextJ", text: "      j--;" },
  { text: "    }" },
  { id: "insert", text: "    list[j + 1] = current;" },
  { text: "  }" },
  { text: "" },
  { id: "done", text: "  return list;" },
  { text: "}" },
];

const recursive: CodeLine[] = [
  { text: "function insertionSort(list) {" },
  { id: "begin", text: "  sortFirst(list, list.length);" },
  { id: "done", text: "  return list;" },
  { text: "}" },
  { text: "" },
  { text: "// Sorts the first count values." },
  { text: "function sortFirst(list, count) {" },
  { id: "base", text: "  if (count <= 1) return;" },
  { id: "again", text: "  sortFirst(list, count - 1);" },
  { text: "" },
  { id: "pick", text: "  const current = list[count - 1];" },
  { id: "startJ", text: "  let j = count - 2;" },
  { text: "" },
  { text: "  // Shift bigger values right, to open a gap." },
  { id: "scan", text: "  while (j >= 0 && list[j] > current) {" },
  { id: "shift", text: "    list[j + 1] = list[j];" },
  { id: "nextJ", text: "    j--;" },
  { text: "  }" },
  { id: "insert", text: "  list[j + 1] = current;" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope. */
interface Locals {
  list: Item[];
  i?: number;
  j?: number;
  count?: number;
  current?: Item;
  [name: string]: unknown;
}

interface Context {
  /** The first this many slots are the sorted part. */
  sortedCount: number;
  /** True from the line that takes the value out until the line that puts it back. */
  holding: boolean;
  /** The value being inserted, by id. */
  heldId: number | null;
  /** The value it is compared with, by id. */
  comparingId: number | null;
  allSorted: boolean;
  comparisons: number;
}

function explain({ id, before }: Stopped<Locals>, context: Context): string {
  const { list, i = 0, j = 0, count = 0, current } = before;
  const value = (slot: number) => list[slot].value;

  switch (id) {
    // The loop version.
    case "pass":
      context.comparingId = null;
      if (i < list.length) {
        context.sortedCount = i;
        return i === 1
          ? "The first value on its own is already a sorted part. Start with the next value."
          : "The sorted part has grown by one. Take the next value.";
      }
      context.allSorted = true;
      return "Every value has been inserted, so the list is sorted.";

    // The recursive version.
    case "begin":
      return "Sort the whole list.";
    case "base":
      if (count <= 1) {
        context.sortedCount = Math.max(context.sortedCount, 1);
        return "One value on its own is already sorted, so this call stops.";
      }
      return `To sort the first ${count} values, first sort the first ${count - 1}.`;
    case "again":
      return `Call sortFirst on the first ${count - 1} values.`;

    // Shared.
    case "pick": {
      const slot = before.count !== undefined ? count - 1 : i;
      context.holding = true;
      context.heldId = list[slot].id;
      return `Take ${value(slot)} out and hold it in current.`;
    }
    case "startJ": {
      const slot = before.count !== undefined ? count - 2 : i - 1;
      return `Start with the value just before it, ${value(slot)}.`;
    }
    case "scan":
      if (j < 0) {
        context.comparingId = null;
        return `Nothing is left to compare with, so ${current!.value} goes at the front.`;
      }
      context.comparisons++;
      context.comparingId = list[j].id;
      return value(j) > current!.value
        ? `${value(j)} is bigger than ${current!.value}, so it moves one place right.`
        : `${value(j)} is not bigger than ${current!.value}, so ${current!.value} goes right after it.`;
    case "shift":
      return `Move ${value(j)} one place to the right.`;
    case "nextJ":
      context.comparingId = null;
      return "Step left to the next value.";
    case "insert":
      context.holding = false;
      context.heldId = null;
      context.comparingId = null;
      context.sortedCount = before.count !== undefined ? count : i + 1;
      return `Put ${current!.value} into the gap.`;

    case "done":
      context.allSorted = true;
      return "Return the sorted list.";

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(after: Locals, context: Context): SortFrame {
  const { list, current } = after;
  const held = context.holding && current ? current : undefined;

  // The gap is where the held value still sits, or, once a value has moved right, the older copy it left behind.
  let gap = -1;
  if (held) {
    gap = list.indexOf(held);
    for (let slot = 0; gap < 0 && slot < list.length - 1; slot++) {
      if (list[slot] === list[slot + 1]) gap = slot;
    }
  }

  const tone = (item: Item, slot: number, row: Bar["row"]): Tone => {
    if (context.allSorted) return "sorted";
    if (item.id === context.heldId) return "current";
    if (item.id === context.comparingId) return "compare";
    if (row === "list" && slot < context.sortedCount) return "sorted";
    return "idle";
  };

  const bars: Bar[] = [];
  list.forEach((item, slot) => {
    if (slot !== gap) bars.push({ id: item.id, value: item.value, slot, row: "list", tone: tone(item, slot, "list") });
  });
  if (held) bars.push({ id: held.id, value: held.value, slot: gap, row: "result", tone: tone(held, gap, "result") });

  return {
    bars: bars.sort((a, b) => a.id - b.id),
    groups: [],
    result: held ? { start: gap, length: 1, label: "current" } : null,
    comparisons: context.comparisons,
  };
}

const explainer = {
  watch: ["list", "i", "j", "count", "current"],
  start: (): Context => ({ sortedCount: 0, holding: false, heldId: null, comparingId: null, allSorted: false, comparisons: 0 }),
  explain,
  draw,
};

export const insertionSort: SortAlgorithm = {
  slug: "insertion-sort",
  name: "Insertion sort",
  summary: "Take the next value out, slide the bigger values in the sorted part one place right, and drop it into the gap.",
  time: { best: "O(n)", worst: "O(n²)" },
  stable: true,
  usesResultRow: true,
  legend: [
    { tone: "current", label: "Being inserted" },
    { tone: "compare", label: "Comparing with" },
    { tone: "sorted", label: "Sorted part" },
  ],
  variants: [
    { id: "iterative", label: "Iterative", space: "O(1)", code: iterative, run: traced(iterative, explainer) },
    { id: "recursive", label: "Recursive", space: "O(n)", code: recursive, run: traced(recursive, explainer) },
  ],
};
