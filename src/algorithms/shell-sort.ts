import type { CodeLine } from "@/engine/types";
import type { Bar, Item, SortAlgorithm, SortFrame, Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** Shell's own gaps, as Wikipedia gives them first: half the length, then half again, down to 1. */
const iterative: CodeLine[] = [
  { text: "function shellSort(list) {" },
  { id: "startGap", text: "  let gap = Math.floor(list.length / 2);" },
  { id: "round", text: "  while (gap > 0) {" },
  { text: "    // Insertion sort on values gap places apart." },
  { id: "pass", text: "    for (let i = gap; i < list.length; i++) {" },
  { id: "pick", text: "      const current = list[i];" },
  { id: "startJ", text: "      let j = i;" },
  { id: "scan", text: "      while (j >= gap && list[j - gap] > current) {" },
  { id: "shift", text: "        list[j] = list[j - gap];" },
  { id: "nextJ", text: "        j = j - gap;" },
  { text: "      }" },
  { id: "insert", text: "      list[j] = current;" },
  { text: "    }" },
  { id: "halve", text: "    gap = Math.floor(gap / 2);" },
  { text: "  }" },
  { id: "done", text: "  return list;" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope. */
interface Locals {
  list: Item[];
  gap?: number;
  i?: number;
  j?: number;
  current?: Item;
  [name: string]: unknown;
}

interface Context {
  gap: number;
  /** The slots i, i - gap, i - 2 * gap and so on: the values this pass sorts among. Null between passes. */
  group: number | null;
  holding: boolean;
  heldId: number | null;
  comparingId: number | null;
  allSorted: boolean;
  comparisons: number;
}

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { list, gap = 1, i = 0, j = 0, current } = before;
  const value = (slot: number) => list[slot].value;

  switch (id) {
    case "startGap":
      return `Start with a gap of ${after.gap}, half the length of the list.`;
    case "round":
      context.group = null;
      if (gap > 0) {
        context.gap = gap;
        return gap === 1
          ? "With a gap of 1 this is plain insertion sort, and it finishes the job."
          : `Sort the values ${gap} places apart.`;
      }
      context.allSorted = true;
      return "The gap is down to 0, so the list is sorted.";
    case "halve":
      context.group = null;
      return `Halve the gap to ${Math.floor(gap / 2)}.`;
    case "pass":
      context.comparingId = null;
      if (i < list.length) {
        context.group = i % gap;
        return `Insert ${value(i)} among the values ${gap} apart before it.`;
      }
      context.group = null;
      return `Every value has been inserted for a gap of ${gap}.`;
    case "pick":
      context.holding = true;
      context.heldId = list[i].id;
      return `Take ${value(i)} out and hold it in current.`;
    case "startJ":
      return `j starts at its place, index ${i}.`;
    case "scan":
      if (j < gap) {
        context.comparingId = null;
        return `Nothing is ${gap} places before index ${j}, so ${current!.value} goes here.`;
      }
      context.comparisons++;
      context.comparingId = list[j - gap].id;
      return value(j - gap) > current!.value
        ? `${value(j - gap)}, ${gap} places back, is bigger than ${current!.value}, so it moves ${gap} places right.`
        : `${value(j - gap)}, ${gap} places back, is not bigger than ${current!.value}, so ${current!.value} goes here.`;
    case "shift":
      return `Move ${value(j - gap)} ${gap} places to the right.`;
    case "nextJ":
      context.comparingId = null;
      return `Step ${gap} places left.`;
    case "insert":
      context.holding = false;
      context.heldId = null;
      context.comparingId = null;
      return j === i ? `${current!.value} goes back where it was.` : `Put ${current!.value} into the gap.`;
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
    const firstAt = new Map<Item, number>();
    for (let slot = 0; gap < 0 && slot < list.length; slot++) {
      const earlier = firstAt.get(list[slot]);
      if (earlier !== undefined) gap = earlier;
      else firstAt.set(list[slot], slot);
    }
  }

  const tone = (item: Item, slot: number, row: Bar["row"]): Tone => {
    if (context.allSorted) return "sorted";
    if (item.id === context.heldId) return "current";
    if (item.id === context.comparingId) return "compare";
    if (row === "list" && context.group !== null && slot % context.gap === context.group) return "active";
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
  watch: ["list", "gap", "i", "j", "current"],
  start: (): Context => ({ gap: 0, group: null, holding: false, heldId: null, comparingId: null, allSorted: false, comparisons: 0 }),
  explain,
  draw,
};

export const shellSort: SortAlgorithm = {
  slug: "shell-sort",
  name: "Shell sort",
  summary:
    "Insertion sort on values far apart first, so small values jump a long way in one move. Halve the gap each round until it is 1.",
  // With Shell's own gaps. Better gap sequences do better in the worst case.
  time: { best: "O(n log n)", worst: "O(n²)" },
  // Values far apart swap past the ones between them, so equal values may change order.
  stable: false,
  usesResultRow: true,
  legend: [
    { tone: "current", label: "Being inserted" },
    { tone: "compare", label: "Comparing with" },
    { tone: "active", label: "Same gap group" },
    { tone: "sorted", label: "Sorted" },
  ],
  variants: [{ id: "iterative", label: "Iterative", space: "O(1)", code: iterative, run: traced(iterative, explainer) }],
};
