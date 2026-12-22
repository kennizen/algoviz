import type { CodeLine } from "@/engine/types";
import type { Item, SortAlgorithm, SortFrame, Tone } from "./sort-frame";
import { drawWithTemp, swapCode } from "./swap";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

const iterative: CodeLine[] = [
  { text: "function selectionSort(list) {" },
  { id: "findLast", text: "  const last = list.length - 1;" },
  { id: "pass", text: "  for (let start = 0; start < last; start++) {" },
  { id: "assume", text: "    let smallest = start;" },
  { text: "" },
  { id: "scan", text: "    for (let i = start + 1; i < list.length; i++) {" },
  { id: "compare", text: "      if (list[i] < list[smallest]) {" },
  { id: "newSmallest", text: "        smallest = i;" },
  { text: "      }" },
  { text: "    }" },
  { text: "" },
  { id: "needSwap", text: "    if (smallest !== start) {" },
  { id: "swap", text: "      swap(list, start, smallest);" },
  { text: "    }" },
  { text: "  }" },
  { text: "" },
  { id: "done", text: "  return list;" },
  { text: "}" },
  ...swapCode,
];

const recursive: CodeLine[] = [
  { text: "function selectionSort(list) {" },
  { id: "begin", text: "  sortFrom(list, 0);" },
  { id: "done", text: "  return list;" },
  { text: "}" },
  { text: "" },
  { text: "// Sorts everything from index start to the end." },
  { text: "function sortFrom(list, start) {" },
  { id: "base", text: "  if (start >= list.length - 1) return;" },
  { id: "assume", text: "  let smallest = start;" },
  { text: "" },
  { id: "scan", text: "  for (let i = start + 1; i < list.length; i++) {" },
  { id: "compare", text: "    if (list[i] < list[smallest]) {" },
  { id: "newSmallest", text: "      smallest = i;" },
  { text: "    }" },
  { text: "  }" },
  { text: "" },
  { id: "needSwap", text: "  if (smallest !== start) {" },
  { id: "swap", text: "    swap(list, start, smallest);" },
  { text: "  }" },
  { id: "again", text: "  sortFrom(list, start + 1);" },
  { text: "}" },
  ...swapCode,
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope. */
interface Locals {
  list: Item[];
  start?: number;
  smallest?: number;
  i?: number;
  first?: number;
  second?: number;
  temp?: Item;
  [name: string]: unknown;
}

interface Context {
  /** Every slot before this one is in its final place. */
  sortedBefore: number;
  allSorted: boolean;
  /** The smallest value found so far in this pass, by id. */
  smallest: number | null;
  /** The value being looked at, by id. */
  looking: number | null;
  comparisons: number;
}

function explain({ id, before }: Stopped<Locals>, context: Context): string {
  const { list, start = 0, smallest = 0, i = 0 } = before;
  const value = (slot: number) => list[slot].value;
  const last = list.length - 1;

  // The start of a pass, in either version.
  const beginPass = () => {
    context.sortedBefore = start;
    context.smallest = null;
    context.looking = null;
    if (start < last) {
      return start === 0 ? "Find the smallest value in the whole list." : "Find the smallest value in the unsorted part.";
    }
    context.allSorted = true;
    return "Only the last value is left, and it must be the biggest. The list is sorted.";
  };

  switch (id) {
    case "findLast":
      return `The last place is index ${last}. Once every other place is filled, it holds the biggest value.`;
    case "pass":
      if (start > 0 && start < last) return `${value(start - 1)} is in its final place. ${beginPass()}`;
      return beginPass();
    case "begin":
      return "Sort the whole list, starting from the first place.";
    case "base":
      return beginPass();
    case "again":
      context.sortedBefore = start + 1;
      context.smallest = null;
      context.looking = null;
      return `${value(start)} is in its final place. Call sortFrom on the rest.`;

    case "assume":
      context.smallest = list[start].id;
      return `Assume ${value(start)}, the first unsorted value, is the smallest.`;

    case "scan":
      if (i < list.length) {
        context.looking = list[i].id;
        return `Look at ${value(i)}.`;
      }
      context.looking = null;
      return `Every value has been checked. The smallest is ${value(smallest)}.`;

    case "compare": {
      context.comparisons++;
      const [candidate, best] = [value(i), value(smallest)];
      if (candidate < best) return `${candidate} is smaller than ${best}, the smallest so far.`;
      return candidate === best
        ? `${candidate} is the same as the smallest so far, so the smallest stays ${best}.`
        : `${candidate} is bigger than ${best}, so the smallest stays ${best}.`;
    }

    case "newSmallest":
      context.smallest = list[i].id;
      return `${value(i)} is the new smallest.`;

    case "needSwap":
      return smallest !== start
        ? `${value(smallest)} is not at the front of the unsorted part yet, so swap it there.`
        : `${value(start)} is already at the front of the unsorted part, so nothing moves.`;

    case "swap":
      return `Call swap to trade the places of ${value(start)} and ${value(smallest)}.`;
    case "hold":
      return `Keep ${value(before.first!)} safe in temp.`;
    case "slideLeft":
      return `Copy ${value(before.second!)} into the front of the unsorted part.`;
    case "place":
      return `Put ${before.temp!.value} from temp where the smallest value was.`;

    case "done":
      context.allSorted = true;
      context.smallest = null;
      context.looking = null;
      return "Return the sorted list.";

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(after: Locals, context: Context): SortFrame {
  const tone = (item: Item, slot: number, row: "list" | "result"): Tone => {
    if (context.allSorted || (row === "list" && slot < context.sortedBefore)) return "sorted";
    if (context.smallest === item.id) return "compare";
    if (context.looking === item.id) return "current";
    return "idle";
  };
  return drawWithTemp(after, tone, context.comparisons);
}

const explainer = {
  watch: ["list", "start", "smallest", "i", "first", "second", "temp"],
  start: (): Context => ({ sortedBefore: 0, allSorted: false, smallest: null, looking: null, comparisons: 0 }),
  explain,
  draw,
};

export const selectionSort: SortAlgorithm = {
  slug: "selection-sort",
  name: "Selection sort",
  summary: "Find the smallest value in the unsorted part and swap it to the front of that part. The sorted part grows by one each pass.",
  time: { best: "O(n²)", worst: "O(n²)" },
  // Swapping can jump a value past an equal one, so equal values may change order.
  stable: false,
  usesResultRow: true,
  legend: [
    { tone: "current", label: "Being looked at" },
    { tone: "compare", label: "Smallest so far" },
    { tone: "sorted", label: "In final place" },
  ],
  variants: [
    { id: "iterative", label: "Iterative", space: "O(1)", code: iterative, run: traced(iterative, explainer) },
    { id: "recursive", label: "Recursive", space: "O(n)", code: recursive, run: traced(recursive, explainer) },
  ],
};
