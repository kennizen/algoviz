import type { CodeLine } from "@/engine/types";
import type { Bar, SearchAlgorithm, SearchInput, SortFrame, Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

const iterative: CodeLine[] = [
  { text: "function binarySearch(list, target) {" },
  { id: "startLow", text: "  let low = 0;" },
  { id: "startHigh", text: "  let high = list.length - 1;" },
  { text: "" },
  { id: "loop", text: "  while (low <= high) {" },
  { id: "findMiddle", text: "    const middle = Math.floor((low + high) / 2);" },
  { id: "compare", text: "    if (list[middle] === target) {" },
  { id: "found", text: "      return middle;" },
  { text: "    }" },
  { id: "isSmaller", text: "    if (list[middle] < target) {" },
  { id: "moveLow", text: "      low = middle + 1;" },
  { text: "    } else {" },
  { id: "moveHigh", text: "      high = middle - 1;" },
  { text: "    }" },
  { text: "  }" },
  { id: "missing", text: "  return -1;" },
  { text: "}" },
];

const recursive: CodeLine[] = [
  { text: "function binarySearch(list, target) {" },
  { id: "top", text: "  return searchRange(list, target, 0, list.length - 1);" },
  { text: "}" },
  { text: "" },
  { text: "// Looks for target from index low to index high." },
  { text: "function searchRange(list, target, low, high) {" },
  { id: "empty", text: "  if (low > high) return -1;" },
  { id: "findMiddle", text: "  const middle = Math.floor((low + high) / 2);" },
  { id: "match", text: "  if (list[middle] === target) return middle;" },
  { id: "isSmaller", text: "  if (list[middle] < target) {" },
  { id: "goRight", text: "    return searchRange(list, target, middle + 1, high);" },
  { text: "  }" },
  { id: "goLeft", text: "  return searchRange(list, target, low, middle - 1);" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. */
interface Locals {
  list: number[];
  target: number;
  low?: number;
  high?: number;
  middle?: number;
  [name: string]: unknown;
}

interface Context {
  /** The indexes still in play. Everything outside is ruled out. Null until the search has a range. */
  range: { low: number; high: number } | null;
  /** All by index. */
  looking: number | null;
  found: number | null;
  /** True once the search has given up. */
  missing: boolean;
  comparisons: number;
}

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { list, target, low = 0, high = 0, middle = 0 } = before;
  const value = list[middle];

  // The range the next step shows. After the last line, the variables are gone, so the range stays as it was.
  if (after.low !== undefined && after.high !== undefined) context.range = { low: after.low, high: after.high };

  const compare = () => {
    context.comparisons++;
    if (value === target) {
      context.found = middle;
      context.looking = null;
      return true;
    }
    return false;
  };
  const nothingLeft = "low is past high, so there is nothing left to search.";
  const giveUp = () => {
    context.missing = true;
    context.looking = null;
    return `${target} is not in the list, so return -1.`;
  };
  const inPlay = () => (low === high ? `Only index ${low} is left to search.` : `Indexes ${low} to ${high} are still in play.`);

  switch (id) {
    // The loop version.
    case "startLow":
      return "low starts at the first index, 0.";
    case "startHigh":
      return `high starts at the last index, ${list.length - 1}. If ${target} is here, it lies between low and high.`;
    case "loop":
      return low <= high ? inPlay() : nothingLeft;
    case "compare":
      return compare() ? `${value} is the target.` : `${value} is not the target.`;
    case "found":
      return `Return its index, ${middle}.`;
    case "moveLow":
      context.looking = null;
      return `Move low to just after the middle. ${value} and everything before it are ruled out.`;
    case "moveHigh":
      context.looking = null;
      return `Move high to just before the middle. ${value} and everything after it are ruled out.`;
    case "missing":
      return giveUp();

    // The recursive version.
    case "top":
      return `Search the whole list, from index 0 to ${list.length - 1}.`;
    case "empty":
      return low > high ? `${nothingLeft} ${giveUp()}` : inPlay();
    case "match":
      return compare() ? `${value} is the target, so return its index, ${middle}.` : `${value} is not the target.`;
    case "goRight":
      context.looking = null;
      return `Search only the part after ${value}.`;
    case "goLeft":
      context.looking = null;
      return `Search only the part before ${value}.`;

    // Shared.
    case "findMiddle": {
      const at = after.middle!;
      context.looking = at;
      return `The middle of indexes ${low} to ${high} is ${at}, which holds ${list[at]}.`;
    }
    case "isSmaller":
      context.comparisons++;
      return value < target
        ? `${value} is smaller than ${target}, so ${target} can only be after it.`
        : `${value} is bigger than ${target}, so ${target} can only be before it.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(after: Locals, context: Context): SortFrame {
  const { range } = context;
  const tone = (slot: number): Tone => {
    if (context.found === slot) return "found";
    if (context.looking === slot) return "current";
    if (context.missing || (range && (slot < range.low || slot > range.high))) return "ruledOut";
    return "idle";
  };
  const bars: Bar[] = after.list.map((value, slot) => ({ id: slot, value, slot, row: "list", tone: tone(slot) }));
  // The panel marks the part still in play.
  const groups = range && range.low <= range.high && !context.missing ? [{ start: range.low, length: range.high - range.low + 1 }] : [];
  return { bars, groups, result: null, comparisons: context.comparisons, target: after.target };
}

const explainer = {
  watch: ["list", "target", "low", "high", "middle"],
  start: (): Context => ({ range: null, looking: null, found: null, missing: false, comparisons: 0 }),
  // Nothing moves in a search, so plain numbers will do.
  args: ({ list, target }: SearchInput) => [[...list], target],
  finish: (_returned: unknown, { list, target }: SearchInput): Locals => ({ list, target }),
  explain,
  draw,
};

export const binarySearch: SearchAlgorithm = {
  slug: "binary-search",
  name: "Binary search",
  summary:
    "In a sorted list, look at the middle value. If it is not the one you want, the order tells you which half to keep. Repeat on that half.",
  time: { best: "O(1)", worst: "O(log n)" },
  needsSorted: true,
  usesResultRow: false,
  legend: [
    { tone: "current", label: "Middle, being looked at" },
    { tone: "ruledOut", label: "Ruled out" },
    { tone: "found", label: "Found" },
  ],
  variants: [
    { id: "iterative", label: "Iterative", space: "O(1)", code: iterative, run: traced(iterative, explainer) },
    { id: "recursive", label: "Recursive", space: "O(log n)", code: recursive, run: traced(recursive, explainer) },
  ],
};
