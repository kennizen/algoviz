import type { CodeLine } from "@/engine/types";
import type { Item, SortAlgorithm, SortFrame, Tone } from "./sort-frame";
import { drawWithTemp, swapCode } from "./swap";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/**
 * Lomuto's partition, as Wikipedia gives it: the last value is the pivot.
 * Values up to the pivot gather at the front, then the pivot goes right after them.
 */
const partitionCode: CodeLine[] = [
  { text: "" },
  { text: "// Puts the pivot in place and returns its index." },
  { text: "function partition(list, low, high) {" },
  { id: "pickPivot", text: "  const pivot = list[high];" },
  { id: "startBoundary", text: "  let boundary = low;" },
  { text: "" },
  { id: "scan", text: "  for (let i = low; i < high; i++) {" },
  { id: "compare", text: "    if (list[i] <= pivot) {" },
  { id: "swapSmall", text: "      swap(list, boundary, i);" },
  { id: "grow", text: "      boundary++;" },
  { text: "    }" },
  { text: "  }" },
  { text: "" },
  { id: "placePivot", text: "  swap(list, boundary, high);" },
  { id: "returnPivot", text: "  return boundary;" },
  { text: "}" },
  ...swapCode,
];

const iterative: CodeLine[] = [
  { text: "function quickSort(list) {" },
  { text: "  // Parts still to sort: lows[n] up to highs[n]." },
  { id: "makeLows", text: "  const lows = [];" },
  { id: "makeHighs", text: "  const highs = [];" },
  { id: "firstLow", text: "  lows[0] = 0;" },
  { id: "firstHigh", text: "  highs[0] = list.length - 1;" },
  { id: "startWaiting", text: "  let waiting = 1;" },
  { text: "" },
  { id: "loop", text: "  while (waiting > 0) {" },
  { id: "takeOne", text: "    waiting--;" },
  { id: "readLow", text: "    const low = lows[waiting];" },
  { id: "readHigh", text: "    const high = highs[waiting];" },
  { id: "needsWork", text: "    if (low < high) {" },
  { id: "callPartition", text: "      const pivotAt = partition(list, low, high);" },
  { text: "      // Left part goes on top, so it is sorted first." },
  { id: "saveRightLow", text: "      lows[waiting] = pivotAt + 1;" },
  { id: "saveRightHigh", text: "      highs[waiting] = high;" },
  { id: "saveLeftLow", text: "      lows[waiting + 1] = low;" },
  { id: "saveLeftHigh", text: "      highs[waiting + 1] = pivotAt - 1;" },
  { id: "addTwo", text: "      waiting = waiting + 2;" },
  { text: "    }" },
  { text: "  }" },
  { text: "" },
  { id: "done", text: "  return list;" },
  { text: "}" },
  ...partitionCode,
];

const recursive: CodeLine[] = [
  { text: "function quickSort(list) {" },
  { id: "top", text: "  sortRange(list, 0, list.length - 1);" },
  { id: "done", text: "  return list;" },
  { text: "}" },
  { text: "" },
  { text: "// Sorts everything from index low to index high." },
  { text: "function sortRange(list, low, high) {" },
  { id: "base", text: "  if (low >= high) return;" },
  { id: "callPartition", text: "  const pivotAt = partition(list, low, high);" },
  { id: "left", text: "  sortRange(list, low, pivotAt - 1);" },
  { id: "right", text: "  sortRange(list, pivotAt + 1, high);" },
  { text: "}" },
  ...partitionCode,
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope. */
interface Locals {
  list: Item[];
  low?: number;
  high?: number;
  pivot?: Item;
  boundary?: number;
  i?: number;
  pivotAt?: number;
  waiting?: number;
  first?: number;
  second?: number;
  temp?: Item;
  [name: string]: unknown;
}

interface Context {
  /** The part being sorted, drawn as a panel. */
  range: { low: number; high: number } | null;
  /** All by id. */
  pivot: number | null;
  looking: number | null;
  /** Values checked in this partition: up to the pivot, or bigger than it. */
  small: Set<number>;
  big: Set<number>;
  /** Values in their final place. */
  done: Set<number>;
  allSorted: boolean;
  comparisons: number;
}

const valuesOf = (items: Item[]) => items.map((item) => item.value).join(", ");

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { list, low = 0, high = 0, boundary = 0, i = 0, pivotAt = 0, waiting = 0 } = before;
  const value = (slot: number) => list[slot].value;
  const part = (from: number, to: number) => valuesOf(list.slice(from, to + 1));
  const pivotValue = () => list.find((item) => item.id === context.pivot)!.value;

  // Choosing the next part to sort, in either version.
  const choosePart = (from: number, to: number) => {
    if (from < to) {
      context.range = { low: from, high: to };
      return `${part(from, to)} has more than one value, so partition it.`;
    }
    context.range = null;
    if (from === to) {
      context.done.add(list[from].id);
      return `${value(from)} is on its own, so it is already in its final place.`;
    }
    return "This part is empty, so there is nothing to do.";
  };

  switch (id) {
    // The loop version.
    case "makeLows":
      return "Make a stack for the parts still to sort. lows holds where each part starts.";
    case "makeHighs":
      return "highs holds where each part ends.";
    case "firstLow":
      return "The first part starts at the front of the list.";
    case "firstHigh":
      return "It ends at the last value, so it is the whole list.";
    case "startWaiting":
      return "One part is waiting to be sorted.";
    case "loop":
      if (waiting > 0) return waiting === 1 ? "One part is still waiting." : `${waiting} parts are still waiting.`;
      context.allSorted = true;
      context.range = null;
      return "No parts are left, so every value is in its final place.";
    case "takeOne":
      return "Take the part on top of the stack.";
    case "readLow":
      return `It starts at index ${after.low}.`;
    case "readHigh":
      return `It ends at index ${after.high}.`;
    case "needsWork":
      return choosePart(low, high);
    case "saveRightLow":
      return "Save the part right of the pivot for later. It starts just after the pivot.";
    case "saveRightHigh":
      return "It ends where this part ended.";
    case "saveLeftLow":
      return "Save the part left of the pivot on top. It starts where this part started.";
    case "saveLeftHigh":
      return "It ends just before the pivot.";
    case "addTwo":
      return "Two more parts are waiting now.";

    // The recursive version.
    case "top":
      return "Sort the whole list, from the first index to the last.";
    case "base":
      return choosePart(low, high);
    case "left":
      return pivotAt - 1 > low
        ? `Sort the part left of the pivot, ${part(low, pivotAt - 1)}.`
        : "Sort the part left of the pivot. It is this small, so the call returns straight away.";
    case "right":
      return pivotAt + 1 < high
        ? `Sort the part right of the pivot, ${part(pivotAt + 1, high)}.`
        : "Sort the part right of the pivot. It is this small, so the call returns straight away.";

    // Shared.
    case "callPartition":
      return `Call partition to split ${part(low, high)} around a pivot.`;
    case "done":
      context.allSorted = true;
      context.range = null;
      return "Return the sorted list.";

    // Inside partition.
    case "pickPivot":
      context.pivot = list[high].id;
      context.small.clear();
      context.big.clear();
      return `Use the last value, ${value(high)}, as the pivot.`;
    case "startBoundary":
      return `boundary marks where the next value up to ${pivotValue()} goes. It starts at the front of this part.`;
    case "scan":
      if (i < high) {
        context.looking = list[i].id;
        return `Look at ${value(i)}.`;
      }
      context.looking = null;
      return `Every value has been checked against the pivot, ${pivotValue()}.`;
    case "compare": {
      context.comparisons++;
      const [checked, pivot] = [value(i), pivotValue()];
      if (checked <= pivot) {
        context.small.add(list[i].id);
        return checked === pivot
          ? `${checked} is the same as the pivot, so it goes to the front part.`
          : `${checked} is smaller than the pivot, ${pivot}, so it goes to the front part.`;
      }
      context.big.add(list[i].id);
      return `${checked} is bigger than the pivot, ${pivot}, so it stays where it is.`;
    }
    case "swapSmall":
      return boundary === i
        ? `${value(i)} is already at the boundary. Swapping it with itself changes nothing.`
        : `Call swap to move ${value(i)} to the boundary, in place of ${value(boundary)}.`;
    case "grow":
      return "Move the boundary one place to the right.";
    case "placePivot":
      return boundary === high
        ? `Nothing is bigger than ${value(high)}, so the pivot is already in place. Swap it with itself.`
        : `Call swap to put the pivot, ${value(high)}, at the boundary, in place of ${value(boundary)}.`;
    case "returnPivot":
      context.done.add(context.pivot!);
      context.pivot = null;
      context.looking = null;
      context.small.clear();
      context.big.clear();
      return `${value(boundary)} is in its final place. Everything before it is up to ${value(boundary)}, and everything after it is bigger.`;

    // Inside swap.
    case "hold":
      return `Keep ${value(before.first!)} safe in temp.`;
    case "slideLeft":
      return before.first === before.second
        ? `Copy ${value(before.second!)} onto itself.`
        : `Copy ${value(before.second!)} over ${value(before.first!)}.`;
    case "place":
      return before.first === before.second
        ? `Put ${before.temp!.value} back from temp. Nothing moved.`
        : `Put ${before.temp!.value} from temp where ${value(before.second!)} was.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(after: Locals, context: Context): SortFrame {
  const tone = (item: Item): Tone => {
    if (context.allSorted || context.done.has(item.id)) return "sorted";
    if (context.pivot === item.id) return "pivot";
    if (context.small.has(item.id)) return "left";
    if (context.big.has(item.id)) return "right";
    if (context.looking === item.id) return "compare";
    return "idle";
  };
  const frame = drawWithTemp(after, tone, context.comparisons);
  const { range } = context;
  return { ...frame, groups: range ? [{ start: range.low, length: range.high - range.low + 1 }] : [] };
}

const explainer = {
  watch: ["list", "low", "high", "pivot", "boundary", "i", "pivotAt", "waiting", "first", "second", "temp"],
  start: (): Context => ({
    range: null,
    pivot: null,
    looking: null,
    small: new Set(),
    big: new Set(),
    done: new Set(),
    allSorted: false,
    comparisons: 0,
  }),
  explain,
  draw,
};

export const quickSort: SortAlgorithm = {
  slug: "quicksort",
  name: "Quicksort",
  summary:
    "Pick a pivot and move every value up to it in front of it, and every bigger value after it. The pivot is then in its final place. Sort the parts on each side the same way.",
  time: { best: "O(n log n)", worst: "O(n²)" },
  // Swaps jump values across the part, past equal ones, so equal values may change order.
  stable: false,
  usesResultRow: true,
  // The recursive version shows the split into smaller parts, which is the idea to learn.
  pageVariant: "recursive",
  legend: [
    { tone: "pivot", label: "Pivot" },
    { tone: "compare", label: "Being looked at" },
    { tone: "left", label: "Up to the pivot" },
    { tone: "right", label: "Bigger than the pivot" },
    { tone: "sorted", label: "In final place" },
  ],
  variants: [
    // The stack holds one entry per part still waiting. Always sorting the left part first, it can grow to O(n).
    { id: "iterative", label: "Iterative", space: "O(n)", code: iterative, run: traced(iterative, explainer) },
    { id: "recursive", label: "Recursive", space: "O(n)", code: recursive, run: traced(recursive, explainer) },
  ],
};
