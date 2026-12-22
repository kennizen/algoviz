import type { CodeLine } from "@/engine/types";
import type { Bar, SortAlgorithm, SortFrame, Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** Counting sort needs one count for every possible value, so its values stay small enough to show them all. */
const MAX_KEY = 9;

/** As Wikipedia gives it: count each value, add the counts up, then place values from the back so equal ones keep their order. */
const iterative: CodeLine[] = [
  { text: "function countingSort(list) {" },
  { id: "startMax", text: "  let max = 0;" },
  { id: "findMax", text: "  for (let i = 0; i < list.length; i++) {" },
  { id: "checkMax", text: "    if (list[i] > max) max = list[i];" },
  { text: "  }" },
  { id: "makeCount", text: "  const count = [];" },
  { id: "clear", text: "  for (let value = 0; value <= max; value++) {" },
  { id: "clearOne", text: "    count[value] = 0;" },
  { text: "  }" },
  { id: "tally", text: "  for (let i = 0; i < list.length; i++) {" },
  { id: "tallyOne", text: "    count[list[i]]++;" },
  { text: "  }" },
  { text: "  // Now count[v] is how many values are at most v." },
  { id: "total", text: "  for (let value = 1; value <= max; value++) {" },
  { id: "totalOne", text: "    count[value] = count[value] + count[value - 1];" },
  { text: "  }" },
  { text: "  // Go backwards, so equal values keep their order." },
  { id: "makeOutput", text: "  const output = [];" },
  { id: "place", text: "  for (let i = list.length - 1; i >= 0; i--) {" },
  { id: "claim", text: "    count[list[i]]--;" },
  { id: "put", text: "    output[count[list[i]]] = list[i];" },
  { text: "  }" },
  { id: "done", text: "  return output;" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope or not set yet. */
interface Locals {
  list: number[];
  max?: number;
  i?: number;
  value?: number;
  count?: number[];
  output?: number[];
  [name: string]: unknown;
}

interface Context {
  /** The list the page was given. At the very end the listing has returned the output, so bars are drawn from this. */
  input: number[];
  /** The input slot being looked at, and the slot holding the biggest value so far. Values are named by input slot. */
  looking: number | null;
  biggest: number | null;
  /** Where each input slot went in the output. */
  placed: Map<number, number>;
  count: number[] | null;
  activeCount: number | null;
  previousCount: number | null;
  /** True once the output exists, so the second row is in use. */
  outputStarted: boolean;
  allSorted: boolean;
  comparisons: number;
}

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { list, max = 0, i = 0, value = 0, count = [] } = before;
  if (after.count) context.count = after.count;
  context.activeCount = null;
  context.previousCount = null;

  switch (id) {
    case "startMax":
      return "max will hold the biggest value. Start it at 0.";
    case "findMax":
      if (i < list.length) {
        context.looking = i;
        return i === 0 ? `First find the biggest value. Look at ${list[i]}.` : `Look at ${list[i]}.`;
      }
      context.looking = null;
      return `The biggest value is ${max}.`;
    case "checkMax":
      context.comparisons++;
      if (list[i] > max) {
        context.biggest = i;
        return `${list[i]} is bigger than ${max}, so max is now ${list[i]}.`;
      }
      return `${list[i]} is not bigger than ${max}.`;
    case "makeCount":
      context.biggest = null;
      return `Make a count list with one place for every value from 0 to ${max}.`;
    case "clear":
      return value <= max ? (value === 0 ? "Start every count at 0." : `Next, the count for ${value}.`) : "Every count starts at 0.";
    case "clearOne":
      context.activeCount = value;
      return `No ${value}s have been counted yet.`;
    case "tally":
      if (i < list.length) {
        context.looking = i;
        return i === 0 ? `Now count each value. Start with ${list[i]}.` : `Count ${list[i]}.`;
      }
      context.looking = null;
      return "Every value has been counted.";
    case "tallyOne": {
      const now = count[list[i]] + 1;
      context.activeCount = list[i];
      return `Add one to the count for ${list[i]}. ${now === 1 ? "It is the first one." : `That makes ${now}.`}`;
    }
    case "total":
      return value <= max
        ? `Add the count for ${value - 1} to the count for ${value}.`
        : "Each count now says how many values are at most that big. The last copy of a value goes just before that.";
    case "totalOne": {
      context.activeCount = value;
      context.previousCount = value - 1;
      const total = count[value] + count[value - 1];
      return `${total} ${total === 1 ? "value is" : "values are"} at most ${value}.`;
    }
    case "makeOutput":
      context.outputStarted = true;
      return "Make an empty output list.";
    case "place":
      if (i >= 0) {
        context.looking = i;
        return i === list.length - 1 ? `Place each value, starting from the back. Take ${list[i]}.` : `Take ${list[i]}.`;
      }
      context.looking = null;
      return "Every value is in the output.";
    case "claim":
      context.activeCount = list[i];
      return `Take one off the count for ${list[i]}. That leaves ${count[list[i]] - 1}, which is where it goes.`;
    case "put":
      context.placed.set(i, count[list[i]]);
      context.activeCount = list[i];
      context.looking = null;
      return `Put ${list[i]} at index ${count[list[i]]} of the output.`;
    case "done":
      context.allSorted = true;
      return "Return the output, which is sorted.";

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(_after: Locals, context: Context): SortFrame {
  const list = context.input;
  const bars: Bar[] = list.map((value, slot) => {
    const at = context.placed.get(slot);
    if (context.allSorted) return { id: slot, value, slot: at!, row: "list", tone: "sorted" };
    if (at !== undefined) return { id: slot, value, slot: at, row: "result", tone: "sorted" };
    const tone: Tone = slot === context.looking ? "current" : slot === context.biggest ? "compare" : "idle";
    return { id: slot, value, slot, row: "list", tone };
  });
  return {
    bars,
    groups: [],
    result: context.outputStarted && !context.allSorted ? { start: 0, length: list.length, label: "output" } : null,
    comparisons: context.comparisons,
    maxValue: MAX_KEY,
    counts: context.count && !context.allSorted
      ? { values: [...context.count], active: context.activeCount, previous: context.previousCount }
      : undefined,
  };
}

const explainer = {
  watch: ["list", "max", "i", "value", "count", "output"],
  start: (input: number[]): Context => ({
    input,
    looking: null,
    biggest: null,
    placed: new Map(),
    count: null,
    activeCount: null,
    previousCount: null,
    outputStarted: false,
    allSorted: false,
    comparisons: 0,
  }),
  // The listing uses values as indexes into count, so it gets plain numbers. Bars are named by their input slot.
  args: (input: number[]) => [[...input]],
  finish: (returned: unknown): Locals => ({ list: returned as number[] }),
  explain,
  draw,
};

export const countingSort: SortAlgorithm = {
  slug: "counting-sort",
  name: "Counting sort",
  summary:
    "Count how many times each value appears. The counts, added up, say exactly where each value goes, so nothing is ever compared with anything else.",
  // k is the biggest value. Each count gets a place, from 0 to k.
  time: { best: "O(n + k)", worst: "O(n + k)" },
  stable: true,
  usesResultRow: true,
  maxValue: MAX_KEY,
  sample: [4, 2, 7, 2, 9, 1, 4, 6],
  legend: [
    { tone: "current", label: "Being looked at" },
    { tone: "compare", label: "Biggest so far" },
    { tone: "sorted", label: "In the output" },
  ],
  variants: [{ id: "iterative", label: "Iterative", space: "O(n + k)", code: iterative, run: traced(iterative, explainer) }],
};
