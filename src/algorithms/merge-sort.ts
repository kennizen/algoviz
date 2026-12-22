import type { CodeLine } from "@/engine/types";
import type { Bar, Item, SortAlgorithm, SortFrame, Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** Merges two sorted neighbours in place: start to middle, and middle to end. */
const mergeCode: CodeLine[] = [
  { text: "" },
  { text: "function merge(list, start, middle, end) {" },
  { id: "makeResult", text: "  const result = [];" },
  { id: "initI", text: "  let i = start;" },
  { id: "initJ", text: "  let j = middle;" },
  { id: "initK", text: "  let k = 0;" },
  { text: "" },
  { id: "loop", text: "  while (i < middle && j < end) {" },
  { id: "compare", text: "    if (list[i] <= list[j]) {" },
  { id: "takeLeft", text: "      result[k] = list[i];" },
  { id: "nextI", text: "      i++;" },
  { text: "    } else {" },
  { id: "takeRight", text: "      result[k] = list[j];" },
  { id: "nextJ", text: "      j++;" },
  { text: "    }" },
  { id: "nextK", text: "    k++;" },
  { text: "  }" },
  { text: "" },
  { text: "  // One side may still have values left." },
  { id: "leftRest", text: "  while (i < middle) {" },
  { id: "leftRestTake", text: "    result[k] = list[i];" },
  { id: "leftRestNextI", text: "    i++;" },
  { id: "leftRestNextK", text: "    k++;" },
  { text: "  }" },
  { id: "rightRest", text: "  while (j < end) {" },
  { id: "rightRestTake", text: "    result[k] = list[j];" },
  { id: "rightRestNextJ", text: "    j++;" },
  { id: "rightRestNextK", text: "    k++;" },
  { text: "  }" },
  { text: "" },
  { text: "  // Copy the merged values back into place." },
  { id: "copy", text: "  for (let n = 0; n < k; n++) {" },
  { id: "copyOne", text: "    list[start + n] = result[n];" },
  { text: "  }" },
  { text: "}" },
];

const iterative: CodeLine[] = [
  { text: "function mergeSort(list) {" },
  { text: "  // Every value starts in a group of its own." },
  { id: "singles", text: "  let size = 1;" },
  { text: "" },
  { id: "round", text: "  while (size < list.length) {" },
  { id: "firstPair", text: "    let start = 0;" },
  { id: "pair", text: "    while (start < list.length) {" },
  { id: "findMiddle", text: "      const middle = start + size;" },
  { id: "alone", text: "      if (middle >= list.length) break;" },
  { id: "findEnd", text: "      let end = middle + size;" },
  { id: "clamp", text: "      if (end > list.length) end = list.length;" },
  { id: "callMerge", text: "      merge(list, start, middle, end);" },
  { id: "nextPair", text: "      start = start + size * 2;" },
  { text: "    }" },
  { id: "grow", text: "    size = size * 2;" },
  { text: "  }" },
  { text: "" },
  { id: "done", text: "  return list;" },
  { text: "}" },
  ...mergeCode,
];

const recursive: CodeLine[] = [
  { text: "function mergeSort(list) {" },
  { id: "top", text: "  sortRange(list, 0, list.length);" },
  { id: "done", text: "  return list;" },
  { text: "}" },
  { text: "" },
  { text: "function sortRange(list, start, end) {" },
  { id: "base", text: "  if (end - start <= 1) return;" },
  { id: "split", text: "  const middle = Math.floor((start + end) / 2);" },
  { id: "left", text: "  sortRange(list, start, middle);" },
  { id: "right", text: "  sortRange(list, middle, end);" },
  { id: "callMerge", text: "  merge(list, start, middle, end);" },
  { text: "}" },
  ...mergeCode,
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope. */
interface Locals {
  list: Item[];
  size?: number;
  start?: number;
  middle?: number;
  end?: number;
  i?: number;
  j?: number;
  k?: number;
  n?: number;
  result?: Item[];
  [name: string]: unknown;
}

interface Range {
  start: number;
  end: number;
}

interface Context {
  /** Runs of columns that are sorted on their own, drawn as panels. */
  groups: { start: number; length: number }[];
  /** The part being worked on, outside a merge. */
  active: Range | null;
  /** The two values being compared, by id. Set for one step only. */
  comparing: [number, number] | null;
  allSorted: boolean;
  comparisons: number;
}

const valuesOf = (items: Item[]) => items.map((item) => item.value).join(", ");

function joinGroups(context: Context, start: number, end: number) {
  context.groups = context.groups.filter((g) => g.start < start || g.start >= end);
  context.groups.push({ start, length: end - start });
  context.groups.sort((a, b) => a.start - b.start);
}

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { list, size = 1, start = 0, middle = 0, end = 0, i = 0, j = 0, k = 0, n = 0, result = [] } = before;
  const length = list.length;
  const values = (from: number, to: number) => valuesOf(list.slice(from, to));
  context.comparing = null;

  switch (id) {
    // The loop version.
    case "singles":
      context.groups = list.map((_, slot) => ({ start: slot, length: 1 }));
      return "Every value starts in a group of its own. A group of one is already sorted.";
    case "round":
      context.active = null;
      return size < length ? `Merge the groups of ${size} in pairs.` : "One group holds every value now, so stop.";
    case "firstPair":
      return "Start with the first pair of groups, at the front.";
    case "nextPair":
      return "Move on to the next pair of groups.";
    case "pair":
      if (start < length) {
        context.active = { start, end: Math.min(start + size * 2, length) };
        return `Take the next pair of groups, starting at ${list[start].value}.`;
      }
      context.active = null;
      return "Every group in this round has been merged.";
    case "findMiddle":
      return "The second group starts right after the first.";
    case "alone":
      return middle >= length ? "This group has no partner, so it waits for the next round." : "It has a partner to merge with.";
    case "findEnd":
      return "Work out where the second group ends.";
    case "clamp":
      return end > length ? "The second group is short, so it stops at the end of the list." : "The second group is full size.";
    case "grow":
      context.active = null;
      return `The groups are now up to ${size * 2} long.`;

    // The recursive version.
    case "top":
      context.active = { start: 0, end: length };
      return "Sort the whole list.";
    case "base":
      context.active = { start, end };
      return end - start <= 1 ? `${list[start].value} is on its own, so it is already sorted.` : `${values(start, end)} has more than one value, so it needs sorting.`;
    case "split": {
      const half = after.middle!;
      context.groups = context.groups.flatMap((g) =>
        g.start === start ? [{ start, length: half - start }, { start: half, length: end - half }] : [g],
      );
      return `Split ${values(start, end)} at the middle.`;
    }
    case "left":
      context.active = { start, end: middle };
      return `Sort the left half, ${values(start, middle)}.`;
    case "right":
      context.active = { start: middle, end };
      return `Sort the right half, ${values(middle, end)}.`;

    // Shared.
    case "callMerge":
      context.active = { start, end };
      return `Merge ${values(start, middle)} with ${values(middle, end)}.`;
    case "done":
      context.allSorted = true;
      context.active = null;
      return "Return the sorted list.";

    // Inside merge.
    case "makeResult":
      context.active = null;
      return "Make an empty result to merge into.";
    case "initI":
      return `i starts at the first value on the left, ${list[start].value}.`;
    case "initJ":
      return `j starts at the first value on the right, ${list[middle].value}.`;
    case "initK":
      return "k counts the values in the result. It starts at 0.";
    case "loop":
      if (i < middle && j < end) return "Both sides still have values, so compare the front two.";
      return i < middle ? "The right side is used up." : "The left side is used up.";
    case "compare": {
      context.comparisons++;
      const [a, b] = [list[i], list[j]];
      context.comparing = [a.id, b.id];
      if (a.value === b.value) return `Both are ${a.value}, so take the left one first.`;
      return a.value < b.value ? `${a.value} is smaller than ${b.value}, so it goes first.` : `${b.value} is smaller than ${a.value}, so it goes first.`;
    }
    case "takeLeft":
    case "leftRestTake":
      return `Put ${list[i].value} into the result.`;
    case "takeRight":
    case "rightRestTake":
      return `Put ${list[j].value} into the result.`;
    case "nextI":
    case "leftRestNextI":
      return "Move i to the next value on the left.";
    case "nextJ":
    case "rightRestNextJ":
      return "Move j to the next value on the right.";
    case "nextK":
    case "leftRestNextK":
    case "rightRestNextK":
      return "The result has one more value, so k goes up.";
    case "leftRest":
      return i < middle ? `${list[i].value} is still waiting on the left.` : "Nothing is left on the left side.";
    case "rightRest":
      return j < end ? `${list[j].value} is still waiting on the right.` : "Nothing is left on the right side.";
    case "copy":
      if (n < k) return "Copy the next value back into the list.";
      joinGroups(context, start, end);
      return `${valuesOf(result)} is now one sorted group.`;
    case "copyOne":
      return `${result[n].value} goes back into its place in the list.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(after: Locals, context: Context): SortFrame {
  const { list, start, middle, end, n, result } = after;
  const bars: Bar[] = [];
  const add = (item: Item, slot: number, row: Bar["row"], tone: Tone) => bars.push({ id: item.id, value: item.value, slot, row, tone });

  if (result && start !== undefined && middle !== undefined && end !== undefined) {
    // Inside merge. Outside its range nothing changes.
    list.forEach((item, slot) => {
      if (slot < start || slot >= end) add(item, slot, "list", "idle");
    });
    if (n !== undefined) {
      // Copying back: the first n values are home again, the rest still wait in the result.
      result.forEach((item, at) => add(item, start + at, at < n ? "list" : "result", "sorted"));
    } else {
      // Merging: a value is either in the result already or still waiting on its side.
      const taken = new Set(result.map((item) => item.id));
      result.forEach((item, at) => add(item, start + at, "result", "sorted"));
      for (let slot = start; slot < end; slot++) {
        const item = list[slot];
        if (taken.has(item.id)) continue;
        const tone = context.comparing?.includes(item.id) ? "compare" : slot < middle ? "left" : "right";
        add(item, slot, "list", tone);
      }
    }
  } else {
    const { active } = context;
    list.forEach((item, slot) => {
      const inside = active && slot >= active.start && slot < active.end;
      add(item, slot, "list", context.allSorted ? "sorted" : inside ? "active" : "idle");
    });
  }

  const inMerge = result && start !== undefined && end !== undefined;
  return {
    bars: bars.sort((a, b) => a.id - b.id),
    groups: context.groups.map((g) => ({ ...g })),
    result: inMerge ? { start: start!, length: end! - start!, label: "Result" } : null,
    comparisons: context.comparisons,
  };
}

const explainer = {
  watch: ["list", "size", "start", "middle", "end", "i", "j", "k", "n", "result"],
  start: (input: number[]): Context => ({
    groups: [{ start: 0, length: input.length }],
    active: null,
    comparing: null,
    allSorted: false,
    comparisons: 0,
  }),
  explain,
  draw,
};

export const mergeSort: SortAlgorithm = {
  slug: "merge-sort",
  name: "Merge sort",
  summary: "Keep splitting the list in half until every part holds one value. Then merge the parts back together, in order, on the way back up.",
  time: { best: "O(n log n)", worst: "O(n log n)" },
  stable: true,
  usesResultRow: true,
  // The recursive version shows the split down and the merge back up, which is the idea to learn.
  pageVariant: "recursive",
  legend: [
    { tone: "active", label: "Part being worked on" },
    { tone: "left", label: "Left group" },
    { tone: "right", label: "Right group" },
    { tone: "compare", label: "Comparing" },
    { tone: "sorted", label: "Sorted" },
  ],
  variants: [
    { id: "iterative", label: "Iterative", space: "O(n)", code: iterative, run: traced(iterative, explainer) },
    { id: "recursive", label: "Recursive", space: "O(n)", code: recursive, run: traced(recursive, explainer) },
  ],
};
