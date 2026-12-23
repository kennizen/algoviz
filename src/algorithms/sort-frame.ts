import type { Algorithm, Operation, Step } from "@/engine/types";

/** What a bar means right now. The stage turns each tone into a colour. */
export type Tone =
  | "idle" | "active" | "current" | "compare" | "left" | "right" | "pivot" | "sorted" | "found" | "ruledOut"
  | "waiting" | "visited";

/** What every page needs from an algorithm, whatever it draws. */
export interface PageAlgorithm<Input, State> extends Algorithm<Input, State> {
  /** The id of the variant the page plays. The first one if left out. */
  pageVariant?: string;
  legend: { tone: Tone; label: string }[];
  /**
   * For a data structure: the things it can do, each with its own listings. The page shows a switch between them.
   * Left out, the page has one operation, made of the algorithm's own time and variants.
   */
  operations?: Operation<Input, State>[];
}

/** A value with an identity, so the stage can follow it as it moves. */
export interface Item {
  id: number;
  value: number;
}

export interface Bar extends Item {
  /** Which column the bar stands in. */
  slot: number;
  /** "list" is the list being sorted. "result" is the second row: merge sort's result, or bubble sort's temp. */
  row: "list" | "result";
  tone: Tone;
}

/** One picture of a sort. Every sorting algorithm draws with this. */
export interface SortFrame {
  /** Always in id order, so each bar keeps its place in the DOM. */
  bars: Bar[];
  /** Runs of columns that belong together, drawn as soft panels. */
  groups: { start: number; length: number }[];
  /** Where the second row is in use, such as merge sort's result or bubble sort's temp, and its label. */
  result: { start: number; length: number; label: string } | null;
  comparisons: number;
  /** The value a search is looking for, drawn as a line across the bars. */
  target?: number;
  /** The biggest value a bar can have, which is a full-height bar. MAX_VALUE if left out. */
  maxValue?: number;
  /** Counting sort's count list, drawn as a row of cells. `active` and `previous` are indexes to mark. */
  counts?: { values: number[]; active: number | null; previous: number | null; label?: string };
  /** Bucket sort's buckets: several dashed boxes in the second row, drawn instead of `result`. */
  boxes?: { start: number; length: number; label: string }[];
}

export type SortStep = Step<SortFrame>;

/** Anything the page draws as bars: sorts and searches. */
export interface BarAlgorithm<Input> extends PageAlgorithm<Input, SortFrame> {
  /** True when the stage needs room for a second row. */
  usesResultRow: boolean;
}

export interface SortAlgorithm extends BarAlgorithm<number[]> {
  /** True when equal values keep their original order. */
  stable: boolean;
  /** The biggest value the input may hold, when it must be smaller than usual. */
  maxValue?: number;
  /** The list the page starts with, when the usual one would not suit. */
  sample?: number[];
}

export interface SearchInput {
  list: number[];
  target: number;
}

export interface SearchAlgorithm extends BarAlgorithm<SearchInput> {
  /** True when the list must be sorted first, as binary search needs. */
  needsSorted: boolean;
}

export function toItems(input: number[]): Item[] {
  return input.map((value, id) => ({ id, value }));
}
