import { describe, expect, it } from "vitest";
import { record } from "@/engine/record";
import { binarySearch } from "../binary-search";
import { linearSearch } from "../linear-search";
import { searches } from "../search-list";
import type { SearchInput } from "../sort-frame";
import { expectBareBones, expectFitsPanel, runListing, seededRandom } from "./test-helpers";

const random = seededRandom(20261223);
const pick = (list: number[]) => list[Math.floor(random() * list.length)];

const lists: number[][] = [
  [2, 1],
  [5, 5, 5],
  [38, 27, 43, 12, 9, 82, 20, 61],
  ...Array.from({ length: 40 }, (_, n) => Array.from({ length: 2 + (n % 15) }, () => 1 + Math.floor(random() * 99))),
];

/** Every list searched for its first value, its last value, a random one of its values and a value it lacks. */
const inputs: SearchInput[] = lists.flatMap((list) => [
  { list, target: list[0] },
  { list, target: list[list.length - 1] },
  { list, target: pick(list) },
  { list, target: 100 },
]);

const ascending = (list: number[]) => [...list].sort((a, b) => a - b);
const sortedInputs = inputs.map(({ list, target }) => ({ list: ascending(list), target }));

const all = searches.flatMap((search) =>
  search.variants.map((variant) => ({
    name: `${search.name}, ${variant.id}`,
    search,
    variant,
    // Binary search is only ever given sorted lists, as the page sorts them first.
    inputs: search.needsSorted ? sortedInputs : inputs,
  })),
);

describe.each(all)("$name", ({ search, variant, inputs }) => {
  it("ends on the index the code returns, or on nothing when it is missing", () => {
    const shown = runListing<[number[], number], number>(variant.code);
    for (const input of inputs) {
      const { bars } = record(variant, input).at(-1)!.state;
      const found = bars.filter((bar) => bar.tone === "found").map((bar) => bar.slot);
      const returned = shown([...input.list], input.target);
      expect(found).toEqual(returned === -1 ? [] : [returned]);
    }
  });

  it("never moves a bar and always shows the target", () => {
    for (const input of inputs) {
      for (const { state } of record(variant, input)) {
        expect(state.bars.map((bar) => bar.value)).toEqual(input.list);
        expect(state.bars.map((bar) => bar.slot)).toEqual(input.list.map((_, slot) => slot));
        expect(state.target).toBe(input.target);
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

  it("shows code that really searches", () => {
    const shown = runListing<[number[], number], number>(variant.code);
    for (const { list, target } of inputs) {
      const returned = shown([...list], target);
      if (!list.includes(target)) expect(returned).toBe(-1);
      // Linear search finds the first copy. Binary search may land on any copy.
      else if (search.needsSorted) expect(list[returned]).toBe(target);
      else expect(returned).toBe(list.indexOf(target));
    }
  });
});

it("linear search steps through every line that runs, like a debugger", () => {
  const lines = (n: number, input: SearchInput) => record(linearSearch.variants[n], input).map((s) => s.line);
  expect(lines(0, { list: [4, 7], target: 7 })).toEqual(["scan", "compare", "scan", "compare", "found"]);
  expect(lines(0, { list: [4, 7], target: 9 })).toEqual(["scan", "compare", "scan", "compare", "scan", "missing"]);
  expect(lines(1, { list: [4, 7], target: 7 })).toEqual(["top", "end", "match", "next", "end", "match"]);
  expect(lines(1, { list: [4, 7], target: 9 })).toEqual(["top", "end", "match", "next", "end", "match", "next", "end"]);
});

it("linear search counts one comparison per value it checks", () => {
  const last = record(linearSearch.variants[0], { list: [38, 27, 43, 12], target: 43 }).at(-1)!;
  expect(last.state.comparisons).toBe(3);
});

it("binary search steps through every line that runs, like a debugger", () => {
  const lines = (n: number, input: SearchInput) => record(binarySearch.variants[n], input).map((s) => s.line);
  expect(lines(0, { list: [4, 7], target: 7 })).toEqual([
    "startLow", "startHigh", "loop", "findMiddle", "compare", "isSmaller", "moveLow", "loop", "findMiddle", "compare", "found",
  ]);
  expect(lines(0, { list: [4, 7], target: 1 })).toEqual([
    "startLow", "startHigh", "loop", "findMiddle", "compare", "isSmaller", "moveHigh", "loop", "missing",
  ]);
  expect(lines(1, { list: [4, 7], target: 7 })).toEqual([
    "top", "empty", "findMiddle", "match", "isSmaller", "goRight", "empty", "findMiddle", "match",
  ]);
  expect(lines(1, { list: [4, 7], target: 1 })).toEqual(["top", "empty", "findMiddle", "match", "isSmaller", "goLeft", "empty"]);
});

it("binary search halves the part in play each time", () => {
  for (const { list, target } of sortedInputs) {
    const looks = record(binarySearch.variants[0], { list, target }).filter((s) => s.line === "findMiddle").length;
    expect(looks).toBeLessThanOrEqual(Math.floor(Math.log2(list.length)) + 1);
  }
});

it("binary search rules out the half it skips", () => {
  const steps = record(binarySearch.variants[0], { list: [9, 12, 20, 27, 38, 43, 61, 82], target: 82 });
  const afterFirstMove = steps.find((s) => s.line === "moveLow")!.state;
  expect(afterFirstMove.bars.filter((bar) => bar.tone === "ruledOut").map((bar) => bar.slot)).toEqual([0, 1, 2, 3]);
  expect(afterFirstMove.groups).toEqual([{ start: 4, length: 4 }]);
});
