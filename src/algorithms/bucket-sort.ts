import type { CodeLine } from "@/engine/types";
import type { Bar, Item, SortAlgorithm, SortFrame, Tone } from "./sort-frame";
import { traced, type Stopped } from "./traced";

// Every line that runs needs an id, so the page can highlight it.

/** How many buckets the listing makes. Few enough that most of them hold several values. */
const BUCKET_COUNT = 5;

/** As Wikipedia gives it: spread the values over buckets by size, sort each bucket with insertion sort, then join them. */
const iterative: CodeLine[] = [
  { text: "function bucketSort(list) {" },
  { id: "startMax", text: "  let max = 0;" },
  { id: "findMax", text: "  for (let i = 0; i < list.length; i++) {" },
  { id: "checkMax", text: "    if (list[i] > max) max = list[i];" },
  { text: "  }" },
  { text: "  // Each bucket takes an equal share of 0 to max." },
  { id: "setCount", text: `  const bucketCount = ${BUCKET_COUNT};` },
  { id: "makeBuckets", text: "  const buckets = [];" },
  { id: "clear", text: "  for (let b = 0; b < bucketCount; b++) {" },
  { id: "clearOne", text: "    buckets[b] = [];" },
  { text: "  }" },
  { id: "spread", text: "  for (let i = 0; i < list.length; i++) {" },
  { id: "scale", text: "    const scaled = list[i] * bucketCount;" },
  { id: "pickBucket", text: "    const b = Math.floor(scaled / (max + 1));" },
  { id: "findBucket", text: "    const bucket = buckets[b];" },
  { id: "drop", text: "    bucket[bucket.length] = list[i];" },
  { text: "  }" },
  { text: "  // Sort each bucket, then copy them back in order." },
  { id: "startNext", text: "  let next = 0;" },
  { id: "eachBucket", text: "  for (let b = 0; b < bucketCount; b++) {" },
  { id: "sortBucket", text: "    insertionSort(buckets[b]);" },
  { id: "copy", text: "    for (let i = 0; i < buckets[b].length; i++) {" },
  { id: "copyOne", text: "      list[next] = buckets[b][i];" },
  { id: "moveNext", text: "      next++;" },
  { text: "    }" },
  { text: "  }" },
  { id: "done", text: "  return list;" },
  { text: "}" },
  { text: "" },
  { text: "function insertionSort(bucket) {" },
  { id: "pass", text: "  for (let i = 1; i < bucket.length; i++) {" },
  { id: "hold", text: "    const current = bucket[i];" },
  { id: "startGap", text: "    let j = i - 1;" },
  { id: "shiftCheck", text: "    while (j >= 0 && bucket[j] > current) {" },
  { id: "shift", text: "      bucket[j + 1] = bucket[j];" },
  { id: "moveGap", text: "      j--;" },
  { text: "    }" },
  { id: "place", text: "    bucket[j + 1] = current;" },
  { text: "  }" },
  { text: "}" },
];

/** The listing's variables, as the tracer reads them. Any of them can be out of scope or not set yet. */
interface Locals {
  list: Item[];
  /** Starts as the number 0, then holds the biggest value itself. */
  max?: Item | number;
  i?: number;
  b?: number;
  bucketCount?: number;
  scaled?: number;
  bucket?: Item[];
  next?: number;
  current?: Item;
  j?: number;
  [name: string]: unknown;
}

interface Context {
  input: number[];
  max: number;
  looking: number | null;
  biggest: number | null;
  /** The ids in each bucket, in the order the bucket holds them. */
  buckets: number[][];
  /** The bucket insertion sort is working on, and the value it holds. */
  sorting: number | null;
  current: number | null;
  /** The value current is being compared with. */
  comparing: number | null;
  /** Where each value was copied back to, by id. */
  copied: Map<number, number>;
  allSorted: boolean;
  comparisons: number;
}

const valueOf = (x: Item | number | undefined) => (x === undefined ? 0 : typeof x === "number" ? x : x.value);

/** The values that land in bucket b: from b / 5 of the way to max + 1, up to just before (b + 1) / 5 of the way. */
function range(b: number, max: number) {
  const low = Math.ceil((b * (max + 1)) / BUCKET_COUNT);
  const high = Math.ceil(((b + 1) * (max + 1)) / BUCKET_COUNT) - 1;
  return { low, high };
}

/**
 * The ids a bucket shows, in order. While insertion sort shifts a value right, it is briefly in two places at once:
 * the left copy is the gap where the held value will go, so the held value is drawn there.
 */
function arranged(bucket: Item[], current: number | null): number[] {
  const ids = bucket.map((item) => item.id);
  for (let p = 0; p + 1 < ids.length; p++) {
    if (ids[p] === ids[p + 1] && current !== null && !ids.includes(current)) {
      ids[p] = current;
      break;
    }
  }
  return ids;
}

function explain({ id, before, after }: Stopped<Locals>, context: Context): string {
  const { list, i = 0, b = 0, next = 0, j = 0 } = before;
  const max = valueOf(before.max);
  const bucket = before.bucket ?? [];
  const current = before.current;
  context.comparing = null;
  // Inside insertion sort the bucket is copied at every step, so it always shows what the bucket holds now.
  if (context.sorting !== null && after.bucket && after.current !== undefined) {
    context.buckets[context.sorting] = arranged(after.bucket, after.current.id);
  }

  switch (id) {
    case "startMax":
      return "max will hold the biggest value. Start it at 0.";
    case "findMax":
      if (i < list.length) {
        context.looking = list[i].id;
        return i === 0 ? `First find the biggest value, to know how wide each bucket is. Look at ${list[i].value}.` : `Look at ${list[i].value}.`;
      }
      context.looking = null;
      return `The biggest value is ${max}.`;
    case "checkMax":
      context.comparisons++;
      if (list[i].value > max) {
        context.biggest = list[i].id;
        return `${list[i].value} is bigger than ${max}, so max is now ${list[i].value}.`;
      }
      return `${list[i].value} is not bigger than ${max}.`;
    case "setCount":
      context.biggest = null;
      context.max = max;
      return `Use ${BUCKET_COUNT} buckets, each for an equal share of the values from 0 to ${max}.`;
    case "makeBuckets":
      return "Make a list to hold the buckets.";
    case "clear":
      return b < BUCKET_COUNT ? `Make bucket ${b}.` : "Every bucket is ready, and empty.";
    case "clearOne": {
      const { low, high } = range(b, max);
      return `Bucket ${b} is for values from ${low} to ${high}. It starts empty.`;
    }
    case "spread":
      if (i < list.length) {
        context.looking = list[i].id;
        return i === 0 ? `Now put each value in its bucket. Start with ${list[i].value}.` : `Next, ${list[i].value}.`;
      }
      context.looking = null;
      return "Every value is in a bucket. Bigger buckets hold bigger values, but inside a bucket the values are not sorted yet.";
    case "scale":
      return `Multiply ${list[i].value} by ${BUCKET_COUNT}, the number of buckets: that gives ${list[i].value * BUCKET_COUNT}.`;
    case "pickBucket": {
      const into = Math.floor((before.scaled ?? 0) / (max + 1));
      return `Divide by ${max + 1}, one more than max, and round down: ${list[i].value} goes in bucket ${into}.`;
    }
    case "findBucket":
      return `Find bucket ${b}.`;
    case "drop":
      context.buckets[b] = (after.bucket ?? []).map((item) => item.id);
      context.looking = null;
      return `Add ${list[i].value} to the end of bucket ${b}.`;

    case "startNext":
      return "next is where the next value goes back in the list. Start at the front.";
    case "eachBucket":
      context.sorting = null;
      return b < BUCKET_COUNT ? `Go to bucket ${b}.` : "Every bucket has been copied back.";
    case "sortBucket":
      context.sorting = b;
      return context.buckets[b].length < 2
        ? `Call insertionSort on bucket ${b}. It holds ${context.buckets[b].length === 0 ? "nothing" : "one value"}, so there is nothing to sort.`
        : `Call insertionSort to sort bucket ${b}.`;
    case "copy":
      context.sorting = null;
      if (context.buckets[b].length === 0) return `Bucket ${b} is empty, so there is nothing to copy.`;
      return i < context.buckets[b].length ? `Copy value ${i + 1} of bucket ${b}.` : `Bucket ${b} is all copied back.`;
    case "copyOne": {
      const itemId = context.buckets[b][i];
      context.copied.set(itemId, next);
      return `Put ${context.input[itemId]} at index ${next} of the list.`;
    }
    case "moveNext":
      return `The next value goes at index ${next + 1}.`;
    case "done":
      context.allSorted = true;
      return "Return the list, which is sorted.";

    case "pass":
      context.current = null;
      if (i < bucket.length) return i === 1 ? `Insert each value into the sorted part on its left. Start with ${bucket[i].value}.` : `Next, ${bucket[i].value}.`;
      return "This bucket is sorted.";
    case "hold":
      context.current = bucket[i].id;
      return `Hold ${bucket[i].value}, so its place can be shifted into.`;
    case "startGap":
      return `Compare it with the values on its left, starting with ${bucket[i - 1].value}.`;
    case "shiftCheck":
      if (j < 0) return `Nothing is left to compare, so ${current!.value} goes at the front.`;
      context.comparisons++;
      context.comparing = bucket[j].id;
      return bucket[j].value > current!.value
        ? `${bucket[j].value} is bigger than ${current!.value}, so it moves right.`
        : `${bucket[j].value} is not bigger than ${current!.value}, so ${current!.value} goes just after it.`;
    case "shift":
      return `Shift ${bucket[j].value} one place right.`;
    case "moveGap":
      return "Look one more place left.";
    case "place":
      context.current = null;
      return `Put ${current!.value} in the gap, at place ${j + 1} of the bucket.`;

    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function draw(_after: Locals, context: Context): SortFrame {
  const { input, buckets, copied } = context;
  // Bucket b's bars start where the buckets before it end, so the second row reads in sorted order once each is sorted.
  const starts: number[] = [];
  let offset = 0;
  for (let b = 0; b < BUCKET_COUNT; b++) {
    starts[b] = offset;
    offset += buckets[b].length;
  }
  const inBucket = new Map<number, { b: number; position: number }>();
  buckets.forEach((ids, b) => ids.forEach((itemId, position) => inBucket.set(itemId, { b, position })));

  const bars: Bar[] = input.map((value, id) => {
    const back = copied.get(id);
    if (back !== undefined) return { id, value, slot: back, row: "list", tone: "sorted" };
    const at = inBucket.get(id);
    if (at) {
      const tone: Tone = id === context.current ? "current" : id === context.comparing ? "compare" : at.b === context.sorting ? "active" : "idle";
      return { id, value, slot: starts[at.b] + at.position, row: "result", tone };
    }
    const tone: Tone = id === context.looking ? "current" : id === context.biggest ? "compare" : "idle";
    return { id, value, slot: id, row: "list", tone };
  });

  const boxes = context.allSorted
    ? []
    : buckets.flatMap((ids, b) => {
      if (ids.length === 0) return [];
      const { low, high } = range(b, context.max);
      return [{ start: starts[b], length: ids.length, label: `${low}–${high}` }];
    });
  return { bars, groups: [], result: null, boxes, comparisons: context.comparisons };
}

const explainer = {
  watch: ["list", "max", "i", "b", "bucketCount", "scaled", "bucket", "next", "current", "j"],
  start: (input: number[]): Context => ({
    input,
    max: 0,
    looking: null,
    biggest: null,
    buckets: Array.from({ length: BUCKET_COUNT }, () => []),
    sorting: null,
    current: null,
    comparing: null,
    copied: new Map(),
    allSorted: false,
    comparisons: 0,
  }),
  explain,
  draw,
};

export const bucketSort: SortAlgorithm = {
  slug: "bucket-sort",
  name: "Bucket sort",
  summary:
    "Spread the values over a few buckets by size, so every value in one bucket is smaller than every value in the next. Sort each small bucket, then join them.",
  // Spread evenly, each bucket holds a few values. If they all land in one bucket, insertion sort does all the work.
  time: { best: "O(n + k)", worst: "O(n²)" },
  // Values go into a bucket in list order, and insertion sort never moves a value past an equal one.
  stable: true,
  usesResultRow: true,
  legend: [
    { tone: "current", label: "Being placed" },
    { tone: "compare", label: "Compared with it" },
    { tone: "active", label: "Bucket being sorted" },
    { tone: "sorted", label: "Back in the list" },
  ],
  variants: [{ id: "iterative", label: "Iterative", space: "O(n + k)", code: iterative, run: traced(iterative, explainer) }],
};
