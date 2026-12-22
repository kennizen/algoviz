import type { CodeLine } from "@/engine/types";
import type { Item, SortAlgorithm, SortFrame, Tone } from "./sort-frame";
import { drawWithTemp, swapCode } from "./swap";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

const iterative: CodeLine[] = [
  { text: "function bubbleSort(list) {" },
  { id: "pass", text: "  for (let end = list.length - 1; end > 0; end--) {" },
  { id: "fresh", text: "    let swapped = false;" },
  { text: "" },
  { id: "step", text: "    for (let i = 0; i < end; i++) {" },
  { id: "compare", text: "      if (list[i] > list[i + 1]) {" },
  { id: "swap", text: "        swap(list, i, i + 1);" },
  { id: "mark", text: "        swapped = true;" },
  { text: "      }" },
  { text: "    }" },
  { text: "" },
  { id: "early", text: "    if (!swapped) break;" },
  { text: "  }" },
  { text: "" },
  { id: "done", text: "  return list;" },
  { text: "}" },
  ...swapCode,
];

const recursive: CodeLine[] = [
  { text: "function bubbleSort(list) {" },
  { id: "begin", text: "  sortUpTo(list, list.length - 1);" },
  { id: "done", text: "  return list;" },
  { text: "}" },
  { text: "" },
  { text: "// Sorts everything from index 0 up to end." },
  { text: "function sortUpTo(list, end) {" },
  { id: "base", text: "  if (end <= 0) return;" },
  { id: "fresh", text: "  let swapped = false;" },
  { text: "" },
  { id: "step", text: "  for (let i = 0; i < end; i++) {" },
  { id: "compare", text: "    if (list[i] > list[i + 1]) {" },
  { id: "swap", text: "      swap(list, i, i + 1);" },
  { id: "mark", text: "      swapped = true;" },
  { text: "    }" },
  { text: "  }" },
  { text: "" },
  { id: "early", text: "  if (!swapped) return;" },
  { id: "again", text: "  sortUpTo(list, end - 1);" },
  { text: "}" },
  ...swapCode,
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope. */
interface Locals {
  list: Item[];
  end?: number;
  i?: number;
  swapped?: boolean;
  first?: number;
  second?: number;
  temp?: Item;
  [name: string]: unknown;
}

interface Context {
  /** Every slot after this one is in its final place. */
  sortedAfter: number;
  allSorted: boolean;
  /** The bar the pass is on and the neighbour it compares with, by id. */
  pair: [number, number] | null;
  passes: number;
  comparisons: number;
}

function explain({ id, before }: Stopped<Locals>, context: Context): string {
  const { list, end = 0, i = 0 } = before;
  const value = (slot: number) => list[slot].value;

  switch (id) {
    case "pass":
      context.pair = null;
      context.sortedAfter = end;
      if (end > 0) {
        context.passes++;
        return context.passes === 1
          ? "Start the first pass. The biggest value will drift to the end."
          : `${value(end + 1)} has reached its final place. Start the next pass.`;
      }
      context.allSorted = true;
      return `${value(1)} has reached its final place. Only the smallest value is left, so the passes are done.`;

    case "begin":
      return "Sort the whole list, from the first place to the last.";

    case "base":
      context.pair = null;
      context.sortedAfter = end;
      if (end > 0) {
        context.passes++;
        return "More than one value is left to sort, so make a pass.";
      }
      context.allSorted = true;
      return "Only the smallest value is left, so this call stops.";

    case "again":
      context.pair = null;
      context.sortedAfter = end - 1;
      return `${value(end)} has reached its final place. Call sortUpTo on the values before it.`;

    case "fresh":
      return "Nothing has moved in this pass yet.";

    case "step":
      if (i < end) {
        context.pair = [list[i].id, list[i + 1].id];
        return `Look at the pair ${value(i)} and ${value(i + 1)}.`;
      }
      context.pair = null;
      return "The pass has reached the sorted part, so it stops.";

    case "compare": {
      context.comparisons++;
      const [left, right] = [value(i), value(i + 1)];
      if (left > right) return `${left} is bigger than ${right}, so they need to swap.`;
      return left === right ? `Both are ${left}, so they stay where they are.` : `${left} is smaller than ${right}, so they stay where they are.`;
    }

    case "swap":
      return `Call swap to trade the places of ${value(i)} and ${value(i + 1)}.`;
    case "hold":
      return `Keep ${value(before.first!)} safe in temp.`;
    case "slideLeft":
      return `Copy ${value(before.second!)} into the left place.`;
    case "place":
      return `Put ${before.temp!.value} from temp into the right place.`;

    case "mark":
      return "Remember that something moved in this pass.";

    case "early":
      if (before.swapped) return "Something moved in this pass, so keep going.";
      context.allSorted = true;
      return "Nothing moved in this pass, so the list is sorted.";

    case "done":
      context.allSorted = true;
      context.pair = null;
      return "Return the sorted list.";

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(after: Locals, context: Context): SortFrame {
  const tone = (item: Item, slot: number, row: "list" | "result"): Tone => {
    if (context.allSorted || (row === "list" && slot > context.sortedAfter)) return "sorted";
    if (context.pair?.[0] === item.id) return "current";
    if (context.pair?.[1] === item.id) return "compare";
    return "idle";
  };
  return drawWithTemp(after, tone, context.comparisons);
}

const explainer = {
  watch: ["list", "end", "i", "swapped", "first", "second", "temp"],
  start: (input: number[]): Context => ({ sortedAfter: input.length - 1, allSorted: false, pair: null, passes: 0, comparisons: 0 }),
  explain,
  draw,
};

export const bubbleSort: SortAlgorithm = {
  slug: "bubble-sort",
  name: "Bubble sort",
  summary: "Compare neighbours and swap them if they are out of order. On every pass, the biggest value not yet in place drifts to the end.",
  time: { best: "O(n)", worst: "O(n²)" },
  stable: true,
  usesResultRow: true,
  legend: [
    { tone: "current", label: "Current position" },
    { tone: "compare", label: "Comparing with" },
    { tone: "sorted", label: "In final place" },
  ],
  variants: [
    { id: "iterative", label: "Iterative", space: "O(1)", code: iterative, run: traced(iterative, explainer) },
    { id: "recursive", label: "Recursive", space: "O(n)", code: recursive, run: traced(recursive, explainer) },
  ],
};
