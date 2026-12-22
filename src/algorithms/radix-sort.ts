import type { CodeLine } from "@/engine/types";
import type { Bar, Item, SortAlgorithm, SortFrame, Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** Least significant digit first, as Wikipedia gives it: a stable counting sort on each digit in turn. */
const iterative: CodeLine[] = [
  { text: "function radixSort(list) {" },
  { id: "startMax", text: "  let max = 0;" },
  { id: "findMax", text: "  for (let i = 0; i < list.length; i++) {" },
  { id: "checkMax", text: "    if (list[i] > max) max = list[i];" },
  { text: "  }" },
  { text: "  // Sort by one digit at a time: ones, then tens." },
  { id: "startPlace", text: "  let place = 1;" },
  { id: "pass", text: "  while (place <= max) {" },
  { id: "sortPass", text: "    list = sortByDigit(list, place);" },
  { id: "nextPlace", text: "    place = place * 10;" },
  { text: "  }" },
  { id: "done", text: "  return list;" },
  { text: "}" },
  { text: "" },
  { text: "// Counting sort on one digit. It is stable, so" },
  { text: "// values keep the order earlier digits gave them." },
  { text: "function sortByDigit(list, place) {" },
  { id: "makeCount", text: "  const count = [];" },
  { id: "clear", text: "  for (let digit = 0; digit < 10; digit++) {" },
  { id: "clearOne", text: "    count[digit] = 0;" },
  { text: "  }" },
  { id: "tally", text: "  for (let i = 0; i < list.length; i++) {" },
  { id: "digitOf", text: "    const digit = Math.floor(list[i] / place) % 10;" },
  { id: "tallyOne", text: "    count[digit]++;" },
  { text: "  }" },
  { text: "  // Now count[d] is how many digits are at most d." },
  { id: "total", text: "  for (let digit = 1; digit < 10; digit++) {" },
  { id: "totalOne", text: "    count[digit] = count[digit] + count[digit - 1];" },
  { text: "  }" },
  { id: "makeOutput", text: "  const output = [];" },
  { id: "place", text: "  for (let i = list.length - 1; i >= 0; i--) {" },
  { id: "digitBack", text: "    const digit = Math.floor(list[i] / place) % 10;" },
  { id: "claim", text: "    count[digit]--;" },
  { id: "put", text: "    output[count[digit]] = list[i];" },
  { text: "  }" },
  { id: "returnOutput", text: "  return output;" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope or not set yet. */
interface Locals {
  list: Item[];
  /** Starts as the number 0, then holds the biggest value itself. */
  max?: Item | number;
  i?: number;
  place?: number;
  digit?: number;
  count?: number[];
  output?: Item[];
  [name: string]: unknown;
}

interface Context {
  /** The values the page was given. Bars are named by their place in it. */
  input: number[];
  /** Bar ids in the order the list holds them, which changes after each digit. */
  order: number[];
  looking: number | null;
  biggest: number | null;
  /** Where each value went in this digit's output, by id. */
  placed: Map<number, number>;
  count: number[] | null;
  activeCount: number | null;
  previousCount: number | null;
  /** The digit place being sorted by, while its output is in use. */
  outputPlace: number | null;
  allSorted: boolean;
  comparisons: number;
}

const valueOf = (x: Item | number | undefined) => (x === undefined ? 0 : typeof x === "number" ? x : x.value);

/** "ones", "tens" or "hundreds", for a place of 1, 10 or 100. */
function placeName(place: number) {
  const names = ["ones", "tens", "hundreds", "thousands"];
  return names[Math.round(Math.log10(place))] ?? `${place}s`;
}

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { list, i = 0, place = 1, count = [] } = before;
  const max = valueOf(before.max);
  const value = (slot: number) => list[slot].value;
  const digitOf = (slot: number) => Math.floor(value(slot) / place) % 10;
  if (after.count) context.count = after.count;
  context.activeCount = null;
  context.previousCount = null;

  switch (id) {
    case "startMax":
      return "max will hold the biggest value. Start it at 0.";
    case "findMax":
      if (i < list.length) {
        context.looking = list[i].id;
        return i === 0 ? `First find the biggest value, to know how many digits to sort by. Look at ${value(i)}.` : `Look at ${value(i)}.`;
      }
      context.looking = null;
      return `The biggest value is ${max}, so it has ${String(max).length} digit${String(max).length === 1 ? "" : "s"}.`;
    case "checkMax":
      context.comparisons++;
      if (value(i) > max) {
        context.biggest = list[i].id;
        return `${value(i)} is bigger than ${max}, so max is now ${value(i)}.`;
      }
      return `${value(i)} is not bigger than ${max}.`;
    case "startPlace":
      context.biggest = null;
      return "Start with the ones digit, the place worth 1.";
    case "pass":
      if (place <= max) return `${max} has a ${placeName(place)} digit, so sort by the ${placeName(place)} digit.`;
      context.allSorted = true;
      return `${max} has no ${placeName(place)} digit, so every digit has been sorted by. The list is sorted.`;
    case "sortPass":
      context.outputPlace = place;
      return `Call sortByDigit to sort the list by its ${placeName(place)} digit.`;
    case "nextPlace":
      return `Move on to the ${placeName(place * 10)} digit.`;
    case "done":
      return "Return the list, which is sorted.";

    case "makeCount":
      return "Make a count list with one place for each digit, 0 to 9.";
    case "clear": {
      const digit = before.digit ?? 0;
      if (digit >= 10) return "Every count starts at 0.";
      return digit === 0 ? "Start every count at 0." : `Next, the count for ${digit}.`;
    }
    case "clearOne":
      context.activeCount = before.digit ?? 0;
      return `The count for ${before.digit} starts at 0.`;
    case "tally":
      if (i < list.length) {
        context.looking = list[i].id;
        return i === 0 ? `Now count each value's ${placeName(place)} digit. Start with ${value(i)}.` : `Count ${value(i)}.`;
      }
      context.looking = null;
      return "Every digit has been counted.";
    case "digitOf":
      return `The ${placeName(place)} digit of ${value(i)} is ${digitOf(i)}.`;
    case "tallyOne": {
      const digit = before.digit ?? 0;
      context.activeCount = digit;
      const now = count[digit] + 1;
      return `Add one to the count for ${digit}. ${now === 1 ? "It is the first one." : `That makes ${now}.`}`;
    }
    case "total": {
      const digit = before.digit ?? 1;
      return digit < 10
        ? `Add the count for ${digit - 1} to the count for ${digit}.`
        : "Each count now says how many values have that digit or a smaller one. The last value with a digit goes just before that.";
    }
    case "totalOne": {
      const digit = before.digit ?? 1;
      context.activeCount = digit;
      context.previousCount = digit - 1;
      const total = count[digit] + count[digit - 1];
      return `${total} ${total === 1 ? "value has" : "values have"} a ${placeName(place)} digit of at most ${digit}.`;
    }
    case "makeOutput":
      return "Make an empty output list.";
    case "place":
      if (i >= 0) {
        context.looking = list[i].id;
        return i === list.length - 1 ? `Place each value, starting from the back. Take ${value(i)}.` : `Take ${value(i)}.`;
      }
      context.looking = null;
      return `Every value is in the output, sorted by its ${placeName(place)} digit.`;
    case "digitBack":
      context.activeCount = digitOf(i);
      return `Its ${placeName(place)} digit is ${digitOf(i)}.`;
    case "claim": {
      const digit = before.digit ?? 0;
      context.activeCount = digit;
      return `Take one off the count for ${digit}. That leaves ${count[digit] - 1}, which is where it goes.`;
    }
    case "put": {
      const digit = before.digit ?? 0;
      context.placed.set(list[i].id, count[digit]);
      context.activeCount = digit;
      context.looking = null;
      return `Put ${value(i)} at index ${count[digit]} of the output.`;
    }
    case "returnOutput":
      // The caller stores the output as the list, so it becomes the order for the next digit.
      context.order = after.list.map((item) => item.id);
      context.placed.clear();
      context.count = null;
      context.outputPlace = null;
      return place === 1
        ? "Return the output. The list is now in order of its ones digit."
        : `Return the output. The list is now in order of its last ${Math.round(Math.log10(place)) + 1} digits.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(after: Locals, context: Context): SortFrame {
  const { input } = context;
  const bars: Bar[] = input.map((value, id) => {
    const slot = context.order.indexOf(id);
    if (context.allSorted) return { id, value, slot, row: "list", tone: "sorted" };
    const at = context.placed.get(id);
    if (at !== undefined) return { id, value, slot: at, row: "result", tone: "active" };
    const tone: Tone = id === context.looking ? "current" : id === context.biggest ? "compare" : "idle";
    return { id, value, slot, row: "list", tone };
  });
  const place = context.outputPlace;
  return {
    bars,
    groups: [],
    result: place !== null && after.output ? { start: 0, length: input.length, label: `output, by ${placeName(place)} digit` } : null,
    comparisons: context.comparisons,
    counts: context.count && !context.allSorted
      ? { values: [...context.count], active: context.activeCount, previous: context.previousCount, label: "one place for each digit" }
      : undefined,
  };
}

const explainer = {
  watch: ["list", "max", "i", "place", "digit", "count", "output"],
  start: (input: number[]): Context => ({
    input,
    order: input.map((_, id) => id),
    looking: null,
    biggest: null,
    placed: new Map(),
    count: null,
    activeCount: null,
    previousCount: null,
    outputPlace: null,
    allSorted: false,
    comparisons: 0,
  }),
  explain,
  draw,
};

export const radixSort: SortAlgorithm = {
  slug: "radix-sort",
  name: "Radix sort",
  summary:
    "Sort by the last digit, then by the one before it, and so on. Each pass is a stable counting sort, so the order from the earlier digits carries through.",
  // d is the number of digits in the biggest value, and each pass counts into 10 places.
  time: { best: "O(d(n + 10))", worst: "O(d(n + 10))" },
  stable: true,
  usesResultRow: true,
  legend: [
    { tone: "current", label: "Being looked at" },
    { tone: "compare", label: "Biggest so far" },
    { tone: "active", label: "In the output" },
    { tone: "sorted", label: "Sorted" },
  ],
  variants: [{ id: "iterative", label: "Iterative", space: "O(n + 10)", code: iterative, run: traced(iterative, explainer) }],
};
