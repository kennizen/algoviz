import { describe, expect, it } from "vitest";
import { record } from "@/engine/record";
import { bubbleSort } from "../bubble-sort";
import { catalog, pages } from "../catalog";
import { graphs } from "../graph-list";
import { searches } from "../search-list";
import { sorts } from "../sort-list";
import { trees } from "../tree-list";
import { heapSort } from "../heap-sort";
import { insertionSort } from "../insertion-sort";
import { mergeSort } from "../merge-sort";
import { quickSort } from "../quick-sort";
import type { SortFrame } from "../sort-frame";
import { expectBareBones, expectFitsPanel, runListing, seededRandom } from "./test-helpers";

const random = seededRandom(20261222);

const inputs: number[][] = [
  [2, 1],
  [1, 2, 3, 4, 5],
  [5, 4, 3, 2, 1],
  [3, 1, 3, 1, 3],
  [38, 27, 43, 3, 9, 82, 10],
  ...Array.from({ length: 60 }, (_, n) => Array.from({ length: 2 + (n % 15) }, () => 1 + Math.floor(random() * 99))),
];

const ascending = (list: number[]) => [...list].sort((a, b) => a - b);
const bySlot = (frame: SortFrame) => [...frame.bars].sort((a, b) => a.slot - b.slot);

const all = sorts.flatMap((sort) => sort.variants.map((variant) => ({ name: `${sort.name}, ${variant.id}`, sort, variant })));

describe.each(all)("$name", ({ sort, variant }) => {
  it("ends with every value sorted and marked as sorted", () => {
    for (const input of inputs) {
      const bars = bySlot(record(variant, input).at(-1)!.state);
      expect(bars.map((bar) => bar.value)).toEqual(ascending(input));
      expect(bars.every((bar) => bar.tone === "sorted")).toBe(true);
    }
  });

  it("is as stable as it says", () => {
    // Each list has equal values. An unstable sort must reorder them in at least one, a stable sort in none.
    const lists = [[3, 1, 3, 1, 3], [2, 2, 1, 3]];
    const keepsOrder = lists.map((list) => {
      const ids = bySlot(record(variant, list).at(-1)!.state).map((bar) => bar.id);
      const equalInOrder = ids.every((id, n) => n === 0 || list[ids[n - 1]] !== list[id] || ids[n - 1] < id);
      return equalInOrder;
    });
    if (sort.stable) expect(keepsOrder).not.toContain(false);
    else expect(keepsOrder).toContain(false);
  });

  it("never loses a bar or puts two in one place", () => {
    for (const input of inputs) {
      for (const { state } of record(variant, input)) {
        expect(state.bars.map((bar) => bar.id)).toEqual(input.map((_, id) => id));
        expect(new Set(state.bars.map((bar) => `${bar.row}${bar.slot}`)).size).toBe(input.length);
      }
    }
  });

  it("only points at lines that exist in the listing", () => {
    const ids = new Set(variant.code.map((line) => line.id).filter(Boolean));
    for (const input of inputs) for (const step of record(variant, input)) expect(ids).toContain(step.line);
  });

  it("shows code with no built-in helpers, so it carries to any language", () => {
    expectBareBones(variant.code);
    expectFitsPanel(variant.code);
  });

  it("shows code that really sorts", () => {
    const shown = runListing<[number[]], number[]>(variant.code);
    for (const input of inputs) expect(shown([...input])).toEqual(ascending(input));
  });
});

it("bubble sort marks the bar it is on and the neighbour it compares with", () => {
  const input = [38, 27, 43, 3, 9, 82, 10];
  const steps = record(bubbleSort.variants[0], input);
  for (const step of steps.filter((s) => s.line === "compare" || s.line === "swap")) {
    const current = step.state.bars.filter((bar) => bar.tone === "current");
    const compared = step.state.bars.filter((bar) => bar.tone === "compare");
    expect(current).toHaveLength(1);
    expect(compared).toHaveLength(1);
    expect(compared[0].slot - current[0].slot).toBe(1);
  }
  // In the first swap 38 is held in temp, 27 slides left, then 38 lands on the right.
  const swapLines = ["hold", "slideLeft", "place"];
  const firstSwap = steps.filter((s) => swapLines.includes(s.line)).slice(0, 3);
  expect(firstSwap.map((s) => s.line)).toEqual(swapLines);
  const where = (step: (typeof steps)[number], value: number) => step.state.bars.find((bar) => bar.value === value)!;
  expect(where(firstSwap[0], 38)).toMatchObject({ row: "result", slot: 0 });
  expect(where(firstSwap[1], 27)).toMatchObject({ row: "list", slot: 0 });
  expect(where(firstSwap[1], 38)).toMatchObject({ row: "result", slot: 1 });
  expect(where(firstSwap[2], 38)).toMatchObject({ row: "list", slot: 1, tone: "current" });
});

it("steps through every line that runs, like a debugger", () => {
  const lines = (variant: (typeof sorts)[number]["variants"][number], input: number[]) => record(variant, input).map((s) => s.line);
  expect(lines(bubbleSort.variants[0], [2, 1])).toEqual([
    "pass", "fresh", "step", "compare", "swap", "hold", "slideLeft", "place", "mark", "step", "early", "pass", "done",
  ]);
  expect(lines(mergeSort.variants[1], [2, 1])).toEqual([
    "top", "base", "split", "left", "base", "right", "base", "callMerge",
    "makeResult", "initI", "initJ", "initK", "loop", "compare", "takeRight", "nextJ", "nextK", "loop",
    "leftRest", "leftRestTake", "leftRestNextI", "leftRestNextK", "leftRest", "rightRest",
    "copy", "copyOne", "copy", "copyOne", "copy", "done",
  ]);
  expect(lines(insertionSort.variants[0], [2, 1])).toEqual([
    "pass", "pick", "startJ", "scan", "shift", "nextJ", "scan", "insert", "pass", "done",
  ]);
  expect(lines(heapSort.variants[0], [1, 2])).toEqual([
    "lastParent", "build", "heapify", "startParent", "loop", "leftChild", "findRight", "pickRight", "settled", "swapDown", "hold", "slideLeft", "place",
    "moveDown", "loop", "build", "extract", "moveMax", "hold", "slideLeft", "place", "restore", "startParent", "loop",
    "extract", "done",
  ]);
  expect(lines(quickSort.variants[1], [2, 1])).toEqual([
    "top", "base", "callPartition", "pickPivot", "startBoundary", "scan", "compare", "scan",
    "placePivot", "hold", "slideLeft", "place", "returnPivot", "left", "base", "right", "base", "done",
  ]);
  expect(lines(quickSort.variants[0], [2, 1])).toEqual([
    "makeLows", "makeHighs", "firstLow", "firstHigh", "startWaiting", "loop", "takeOne", "readLow", "readHigh", "needsWork",
    "callPartition", "pickPivot", "startBoundary", "scan", "compare", "scan", "placePivot", "hold", "slideLeft", "place", "returnPivot",
    "saveRightLow", "saveRightHigh", "saveLeftLow", "saveLeftHigh", "addTwo",
    "loop", "takeOne", "readLow", "readHigh", "needsWork", "loop", "takeOne", "readLow", "readHigh", "needsWork", "loop", "done",
  ]);
});

it("every page plays a version that exists", () => {
  for (const sort of sorts) {
    if (sort.pageVariant) expect(sort.variants.map((v) => v.id)).toContain(sort.pageVariant);
  }
  expect(mergeSort.pageVariant).toBe("recursive");
});

it("every sidebar link has a page of its kind", () => {
  const lists = { sort: sorts, search: searches, tree: trees, graph: graphs };
  for (const { slug, kind } of pages) {
    expect(lists[kind].map((algorithm) => algorithm.slug)).toContain(slug);
  }
  const linked = catalog.flatMap((section) => section.groups.flatMap((g) => g.items.flatMap((item) => item.slug ?? [])));
  expect(pages).toHaveLength(linked.length);
  expect(pages).toHaveLength(sorts.length + searches.length + trees.length + graphs.length);
});
