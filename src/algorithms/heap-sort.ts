import type { CodeLine } from "@/engine/types";
import type { Item, SortAlgorithm, SortFrame, Tone } from "./sort-frame";
import { drawWithTemp, swapCode } from "./swap";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** Both versions share this. Only siftDown differs. */
const heapSortCode: CodeLine[] = [
  { text: "function heapSort(list) {" },
  { text: "  // Make a max heap: no child bigger than its parent." },
  { id: "lastParent", text: "  const lastParent = Math.floor(list.length / 2) - 1;" },
  { id: "build", text: "  for (let start = lastParent; start >= 0; start--) {" },
  { id: "heapify", text: "    siftDown(list, start, list.length);" },
  { text: "  }" },
  { text: "  // Move the biggest to the end, then fix the heap." },
  { id: "extract", text: "  for (let end = list.length - 1; end > 0; end--) {" },
  { id: "moveMax", text: "    swap(list, 0, end);" },
  { id: "restore", text: "    siftDown(list, 0, end);" },
  { text: "  }" },
  { id: "done", text: "  return list;" },
  { text: "}" },
  { text: "" },
  { text: "// The children of index n are at 2n + 1 and 2n + 2." },
  { text: "// Only the first size values count as the heap." },
];

const iterative: CodeLine[] = [
  ...heapSortCode,
  { text: "function siftDown(list, root, size) {" },
  { id: "startParent", text: "  let parent = root;" },
  { id: "loop", text: "  while (2 * parent + 1 < size) {" },
  { id: "leftChild", text: "    let child = 2 * parent + 1;" },
  { id: "findRight", text: "    const right = child + 1;" },
  { id: "pickRight", text: "    if (right < size && list[right] > list[child]) {" },
  { id: "useRight", text: "      child = right;" },
  { text: "    }" },
  { id: "settled", text: "    if (list[parent] >= list[child]) return;" },
  { id: "swapDown", text: "    swap(list, parent, child);" },
  { id: "moveDown", text: "    parent = child;" },
  { text: "  }" },
  { text: "}" },
  ...swapCode,
];

const recursive: CodeLine[] = [
  ...heapSortCode,
  { text: "function siftDown(list, parent, size) {" },
  { id: "leftChild", text: "  let child = 2 * parent + 1;" },
  { id: "leaf", text: "  if (child >= size) return;" },
  { id: "findRight", text: "  const right = child + 1;" },
  { id: "pickRight", text: "  if (right < size && list[right] > list[child]) {" },
  { id: "useRight", text: "    child = right;" },
  { text: "  }" },
  { id: "settled", text: "  if (list[parent] >= list[child]) return;" },
  { id: "swapDown", text: "  swap(list, parent, child);" },
  { id: "again", text: "  siftDown(list, child, size);" },
  { text: "}" },
  ...swapCode,
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope. */
interface Locals {
  list: Item[];
  start?: number;
  end?: number;
  root?: number;
  parent?: number;
  child?: number;
  size?: number;
  first?: number;
  second?: number;
  temp?: Item;
  [name: string]: unknown;
}

interface Context {
  /** The first this many slots are the heap. The rest are in their final places. */
  heapSize: number;
  /** The value sifting down, and the child it is compared with, by id. */
  sifting: number | null;
  child: number | null;
  allSorted: boolean;
  comparisons: number;
}

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { list, start = 0, end = 0, root = 0, parent = 0, child = 0, size = 0 } = before;
  const value = (slot: number) => list[slot].value;
  const settle = () => {
    context.sifting = null;
    context.child = null;
  };

  switch (id) {
    // heapSort.
    case "lastParent":
      return `The last value with a child is at index ${Math.floor(list.length / 2) - 1}. Everything after it is a leaf.`;
    case "build":
      if (start >= 0) {
        context.heapSize = list.length;
        return start === Math.floor(list.length / 2) - 1
          ? `First make a max heap. Start at index ${start}.`
          : `Next, index ${start}.`;
      }
      return `Every parent is now at least as big as its children, so the list is a max heap. ${value(0)} is the biggest.`;
    case "heapify":
      return `Sift ${value(start)} down until it is at least as big as its children.`;
    case "extract":
      if (end > 0) {
        context.heapSize = end + 1;
        return `The heap holds ${end + 1} values. The biggest, ${value(0)}, is at the front.`;
      }
      context.heapSize = 0;
      return "Only one value is left in the heap, and it is the smallest, so it is already in place.";
    case "moveMax":
      return `Call swap to move ${value(0)} to the end of the heap, its final place.`;
    case "restore":
      context.heapSize = end;
      return `${value(0)} is at the front now, so sift it down to make the rest a heap again.`;
    case "done":
      context.allSorted = true;
      settle();
      return "Return the sorted list.";

    // siftDown.
    case "startParent":
      context.sifting = list[root].id;
      return `Start at ${value(root)}.`;
    case "loop":
      if (2 * parent + 1 < size) return `${value(parent)} has at least one child in the heap.`;
      settle();
      return `${value(parent)} has no children in the heap, so it has settled.`;
    case "leftChild": {
      const left = after.child!;
      context.sifting = list[parent].id;
      if (left < size) {
        context.child = list[left].id;
        return `Its left child is ${value(left)}.`;
      }
      return `Its left child would be at index ${left}, past the end of the heap.`;
    }
    case "leaf":
      if (child >= size) {
        settle();
        return `${value(parent)} has no children in the heap, so it has settled.`;
      }
      return "It has a child, so keep going.";
    case "findRight":
      return child + 1 < size ? `Its right child would be at index ${child + 1}.` : `Its right child would be at index ${child + 1}, past the end of the heap.`;
    case "pickRight":
      if (child + 1 >= size) return "There is no right child.";
      context.comparisons++;
      return value(child + 1) > value(child)
        ? `The right child, ${value(child + 1)}, is bigger than ${value(child)}.`
        : `The left child, ${value(child)}, is at least as big as the right one, ${value(child + 1)}.`;
    case "useRight":
      context.child = list[child + 1].id;
      return "So compare with the right child instead.";
    case "settled":
      context.comparisons++;
      if (value(parent) >= value(child)) {
        settle();
        return `${value(parent)} is at least as big as ${value(child)}, so it has settled.`;
      }
      return `${value(parent)} is smaller than ${value(child)}, so they swap.`;
    case "swapDown":
      return `Call swap to move ${value(parent)} down and ${value(child)} up.`;
    case "moveDown":
      context.child = null;
      return `Follow ${value(child)} down to its new place.`;
    case "again":
      context.child = null;
      return `Keep sifting ${value(child)} down from its new place.`;

    // swap.
    case "hold":
      return `Keep ${value(before.first!)} safe in temp.`;
    case "slideLeft":
      return `Copy ${value(before.second!)} over ${value(before.first!)}.`;
    case "place":
      return `Put ${before.temp!.value} from temp where ${value(before.second!)} was.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(after: Locals, context: Context): SortFrame {
  const tone = (item: Item, slot: number, row: "list" | "result"): Tone => {
    if (context.allSorted || (row === "list" && slot >= context.heapSize && context.heapSize < after.list.length)) return "sorted";
    if (item.id === context.sifting) return "current";
    if (item.id === context.child) return "compare";
    return "idle";
  };
  const frame = drawWithTemp(after, tone, context.comparisons);
  // The panel marks the heap. Values to its right are in their final places.
  const heap = context.allSorted || context.heapSize === 0 ? [] : [{ start: 0, length: context.heapSize }];
  return { ...frame, groups: heap };
}

const explainer = {
  watch: ["list", "start", "end", "root", "parent", "child", "size", "first", "second", "temp"],
  start: (input: number[]): Context => ({ heapSize: input.length, sifting: null, child: null, allSorted: false, comparisons: 0 }),
  explain,
  draw,
};

export const heapSort: SortAlgorithm = {
  slug: "heap-sort",
  name: "Heap sort",
  summary:
    "Arrange the list as a max heap, where every parent is at least as big as its children. Then move the biggest value to the end, fix the heap, and repeat.",
  time: { best: "O(n log n)", worst: "O(n log n)" },
  // Swaps jump values far across the list, so equal values may change order.
  stable: false,
  usesResultRow: true,
  legend: [
    { tone: "current", label: "Sifting down" },
    { tone: "compare", label: "Child it is compared with" },
    { tone: "sorted", label: "In final place" },
  ],
  variants: [
    { id: "iterative", label: "Iterative", space: "O(1)", code: iterative, run: traced(iterative, explainer) },
    // siftDown calls itself once per level of the heap.
    { id: "recursive", label: "Recursive", space: "O(log n)", code: recursive, run: traced(recursive, explainer) },
  ],
};
