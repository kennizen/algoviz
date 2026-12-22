import type { CodeLine } from "@/engine/types";
import type { Bar, SearchAlgorithm, SearchInput, SortFrame, Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

const iterative: CodeLine[] = [
  { text: "function linearSearch(list, target) {" },
  { id: "scan", text: "  for (let i = 0; i < list.length; i++) {" },
  { id: "compare", text: "    if (list[i] === target) {" },
  { id: "found", text: "      return i;" },
  { text: "    }" },
  { text: "  }" },
  { id: "missing", text: "  return -1;" },
  { text: "}" },
];

const recursive: CodeLine[] = [
  { text: "function linearSearch(list, target) {" },
  { id: "top", text: "  return searchFrom(list, target, 0);" },
  { text: "}" },
  { text: "" },
  { text: "// Looks for target from index i to the end." },
  { text: "function searchFrom(list, target, i) {" },
  { id: "end", text: "  if (i >= list.length) return -1;" },
  { id: "match", text: "  if (list[i] === target) return i;" },
  { id: "next", text: "  return searchFrom(list, target, i + 1);" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. */
interface Locals {
  list: number[];
  target: number;
  i?: number;
  [name: string]: unknown;
}

interface Context {
  /** All by index. */
  looking: number | null;
  ruledOut: Set<number>;
  found: number | null;
  /** True once the search has given up. */
  missing: boolean;
  comparisons: number;
}

function explain({ id, before }: Stopped<Locals>, context: Context): string {
  const { list, target, i = 0 } = before;

  const compare = () => {
    context.comparisons++;
    if (list[i] === target) {
      context.found = i;
      context.looking = null;
      return true;
    }
    context.ruledOut.add(i);
    return false;
  };
  const giveUp = () => {
    context.missing = true;
    context.looking = null;
    return `${target} is not in the list, so return -1.`;
  };

  switch (id) {
    // The loop version.
    case "scan":
      if (i < list.length) {
        context.looking = i;
        return i === 0 ? `Start at the front. Look at ${list[i]}.` : `Look at the next value, ${list[i]}.`;
      }
      context.looking = null;
      return "Every value has been checked.";
    case "compare":
      return compare() ? `${list[i]} is the target.` : `${list[i]} is not ${target}, so move on.`;
    case "found":
      return `Return its index, ${i}.`;
    case "missing":
      return giveUp();

    // The recursive version.
    case "top":
      return `Search for ${target}, starting from the front.`;
    case "end":
      if (i >= list.length) return `Index ${i} is past the end. ${giveUp()}`;
      context.looking = i;
      return `Look at ${list[i]}.`;
    case "match":
      return compare() ? `${list[i]} is the target, so return its index, ${i}.` : `${list[i]} is not ${target}.`;
    case "next":
      return "Search the rest of the list, from the next index.";

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(after: Locals, context: Context): SortFrame {
  const tone = (slot: number): Tone => {
    if (context.found === slot) return "found";
    if (context.looking === slot) return "current";
    if (context.missing || context.ruledOut.has(slot)) return "ruledOut";
    return "idle";
  };
  const bars: Bar[] = after.list.map((value, slot) => ({ id: slot, value, slot, row: "list", tone: tone(slot) }));
  return { bars, groups: [], result: null, comparisons: context.comparisons, target: after.target };
}

const explainer = {
  watch: ["list", "target", "i"],
  start: (): Context => ({ looking: null, ruledOut: new Set(), found: null, missing: false, comparisons: 0 }),
  // Nothing moves in a search, so plain numbers will do.
  args: ({ list, target }: SearchInput) => [[...list], target],
  finish: (_returned: unknown, { list, target }: SearchInput): Locals => ({ list, target }),
  explain,
  draw,
};

export const linearSearch: SearchAlgorithm = {
  slug: "linear-search",
  name: "Linear search",
  summary: "Check each value in turn, from the front, until you find the one you want or run out of values.",
  time: { best: "O(1)", worst: "O(n)" },
  needsSorted: false,
  usesResultRow: false,
  legend: [
    { tone: "current", label: "Being looked at" },
    { tone: "ruledOut", label: "Checked, not it" },
    { tone: "found", label: "Found" },
  ],
  variants: [
    { id: "iterative", label: "Iterative", space: "O(1)", code: iterative, run: traced(iterative, explainer) },
    { id: "recursive", label: "Recursive", space: "O(n)", code: recursive, run: traced(recursive, explainer) },
  ],
};
