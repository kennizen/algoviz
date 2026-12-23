import { identity } from "@/engine/trace";
import type { CodeLine } from "@/engine/types";
import { emptyScene, linkBetween, pointers, strip, type Scene, type SceneBox, type StructureFrame } from "./scene";
import type { Tone } from "./sort-frame";
import { missingValue, presentValue, randomDistinct, randomInt, structure, type StructureInput } from "./structure";
import { traced, type Stopped } from "./traced";

/** How many buckets the table has. A prime spreads keys more evenly. */
export const BUCKETS = 7;
/** The most keys the table starts with, and the longest a chain may be, so it fits. */
export const MAX_KEYS = 12;
export const MAX_CHAIN = 4;

// Every line that runs needs an id, so the page can highlight it.

const insert: CodeLine[] = [
  { text: "function insert(table, key) {" },
  { text: "  // The hash picks the bucket: the remainder." },
  { id: "hash", text: "  let index = key % table.length;" },
  { id: "start", text: "  let node = table[index];" },
  { id: "loop", text: "  while (node !== null) {" },
  { id: "check", text: "    if (node.key === key) return false;" },
  { id: "step", text: "    node = node.next;" },
  { text: "  }" },
  { text: "  // Not there yet: add it at the front of the chain." },
  { id: "add", text: "  table[index] = { key: key, next: table[index] };" },
  { id: "done", text: "  return true;" },
  { text: "}" },
];

const search: CodeLine[] = [
  { text: "function search(table, key) {" },
  { id: "hash", text: "  let index = key % table.length;" },
  { id: "start", text: "  let node = table[index];" },
  { id: "loop", text: "  while (node !== null) {" },
  { id: "check", text: "    if (node.key === key) return node;" },
  { id: "step", text: "    node = node.next;" },
  { text: "  }" },
  { id: "missing", text: "  return null;" },
  { text: "}" },
];

const remove: CodeLine[] = [
  { text: "function remove(table, key) {" },
  { id: "hash", text: "  let index = key % table.length;" },
  { id: "start", text: "  let node = table[index];" },
  { id: "startPrev", text: "  let prev = null;" },
  { id: "loop", text: "  while (node !== null) {" },
  { id: "check", text: "    if (node.key === key) {" },
  { id: "isFirst", text: "      if (prev === null) {" },
  { id: "dropFirst", text: "        table[index] = node.next;" },
  { text: "      } else {" },
  { id: "skip", text: "        prev.next = node.next;" },
  { text: "      }" },
  { id: "done", text: "      return true;" },
  { text: "    }" },
  { id: "movePrev", text: "    prev = node;" },
  { id: "step", text: "    node = node.next;" },
  { text: "  }" },
  { id: "missing", text: "  return false;" },
  { text: "}" },
];

interface HashNode {
  key: number;
  next: HashNode | null;
}

type Table = (HashNode | null)[];

interface Locals {
  table?: Table;
  key?: number;
  index?: number;
  node?: HashNode | null;
  prev?: HashNode | null;
  $args?: [Table, number];
  [name: string]: unknown;
}

interface Context {
  bucket: number | null;
  marks: Map<number, Tone>;
  result: string | null;
  removed: HashNode | null;
  compared: number;
}

/** The table as the listing takes it: each key goes in at the front of its bucket's chain, in the order typed. */
export function makeTable(keys: number[]): Table {
  const table: Table = [];
  for (let index = 0; index < BUCKETS; index++) table.push(null);
  for (const key of keys) table[key % BUCKETS] = { key, next: table[key % BUCKETS] };
  return table;
}

function chainLength(keys: number[], bucket: number) {
  return keys.filter((key) => key % BUCKETS === bucket).length;
}

function hashSentence(key: number) {
  return `${key} % ${BUCKETS} is ${key % BUCKETS}, so ${key} belongs in bucket ${key % BUCKETS}.`;
}

/** The lines the three listings share: hashing, then walking a chain. */
function explainWalk(id: string, before: Locals, after: Locals, context: Context): string | null {
  const key = before.key!;
  const { node } = before;
  switch (id) {
    case "hash":
      context.bucket = key % BUCKETS;
      return hashSentence(key);
    case "start":
      return after.node ? `Start at the first node in bucket ${before.index}, ${after.node.key}.` : `Bucket ${before.index} is empty.`;
    case "loop":
      if (!node) return "node is null: the end of the chain.";
      context.marks.set(identity(node), "compare");
      return `node is ${node.key}.`;
    case "step":
      context.marks.set(identity(node!), "ruledOut");
      return node!.next ? `Follow the chain to ${node!.next.key}.` : "Follow the chain: it ends here.";
    default:
      return null;
  }
}

function explainInsert({ id, before, after }: Stopped<Locals>, context: Context): string {
  const shared = explainWalk(id, before, after, context);
  if (shared) return shared;
  const key = before.key!;
  switch (id) {
    case "check":
      context.compared++;
      if (before.node!.key === key) {
        context.marks.set(identity(before.node!), "found");
        context.result = "false";
        return `${key} is already here. Return false: a key goes in once.`;
      }
      return `${before.node!.key} is not ${key}.`;
    case "add": {
      const first = after.table![before.index!];
      if (first) context.marks.set(identity(first), "current");
      return before.table![before.index!]
        ? `Make a node for ${key} that points at the old first node, and make it the bucket's first node.`
        : `Make a node for ${key} and put it in the empty bucket.`;
    }
    case "done":
      context.result = "true";
      return `Return true. Only one chain was walked, however many keys the table holds.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainSearch({ id, before, after }: Stopped<Locals>, context: Context): string {
  const shared = explainWalk(id, before, after, context);
  if (shared) return shared;
  const key = before.key!;
  switch (id) {
    case "check":
      context.compared++;
      if (before.node!.key === key) {
        context.marks.set(identity(before.node!), "found");
        context.result = `node ${key}`;
        return `${key} is here. Return its node.`;
      }
      return `${before.node!.key} is not ${key}.`;
    case "missing":
      context.result = "null";
      return `Return null: ${key} is not in its bucket, so it is not in the table.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

function explainRemove({ id, before, after }: Stopped<Locals>, context: Context): string {
  const shared = explainWalk(id, before, after, context);
  if (shared) return shared;
  const key = before.key!;
  const { node, prev } = before;
  switch (id) {
    case "startPrev":
      return "prev stays one node behind, so it can point past the node to remove.";
    case "check":
      context.compared++;
      return node!.key === key ? `${key} is here. Remove it.` : `${node!.key} is not ${key}.`;
    case "isFirst":
      return prev === null ? `It is the first node in the bucket.` : `It comes after ${prev!.key}.`;
    case "dropFirst":
      context.removed = node!;
      return node!.next ? `Make ${node!.next.key} the bucket's first node. ${key} drops out.` : `The bucket is now empty. ${key} drops out.`;
    case "skip":
      context.removed = node!;
      return node!.next ? `Point ${prev!.key} straight at ${node!.next.key}, past ${key}.` : `Point ${prev!.key} at null, past ${key}.`;
    case "done":
      context.result = "true";
      return "Return true.";
    case "movePrev":
      return `prev moves on to ${node!.key}.`;
    case "missing":
      context.result = "false";
      return `Return false: ${key} is not in the table.`;
    default:
      throw new Error(`No sentence for line "${id}".`);
  }
}

const ROW_GAP = 8.4;
const TOP = 6;
/** Extra space under the bucket being worked on, so a pointer's name fits under its chain. */
const POINTER_ROOM = 5.6;

function rowY(bucket: number, context: Context) {
  return TOP + bucket * ROW_GAP + (context.bucket !== null && bucket > context.bucket ? POINTER_ROOM : 0);
}

/** Buckets in a column on the left, each with its chain to the right. */
function drawTable(table: Table, locals: Record<string, HashNode | null | undefined>, context: Context, label: string, key: number): StructureFrame {
  const scene: Scene = emptyScene(100, TOP + BUCKETS * ROW_GAP + POINTER_ROOM);
  const nodes = new Map<number, SceneBox>();
  let keys = 0;
  for (let bucket = 0; bucket < BUCKETS; bucket++) {
    const y = rowY(bucket, context);
    const head: SceneBox = {
      key: `bucket ${bucket}`,
      x: 18,
      y,
      w: 8,
      h: 6,
      text: String(bucket),
      tone: bucket === context.bucket ? "compare" : "idle",
    };
    scene.boxes.push(head);
    let previous = head;
    let column = 0;
    for (let node = table[bucket]; node; node = node.next) {
      keys++;
      const box: SceneBox = {
        key: String(identity(node)),
        x: 34 + column * 13,
        y,
        w: 8.5,
        h: 6,
        text: String(node.key),
        tone: context.marks.get(identity(node)) ?? "active",
      };
      nodes.set(identity(node), box);
      scene.boxes.push(box);
      scene.links.push(linkBetween(`next ${previous.key}`, previous, box, "idle"));
      previous = box;
      column++;
    }
  }
  // A removed node drops out to the right of its chain, faded, until the end.
  if (context.removed && !nodes.has(identity(context.removed))) {
    const bucket = context.removed.key % BUCKETS;
    const box: SceneBox = {
      key: String(identity(context.removed)),
      x: 90,
      y: rowY(bucket, context),
      w: 8.5,
      h: 6,
      text: String(context.removed.key),
      tone: "ruledOut",
    };
    nodes.set(identity(context.removed), box);
    scene.boxes.push(box);
  }
  scene.labels.push({ key: "buckets", x: 6, y: rowY(0, context), text: "bucket" });

  const marks: Parameters<typeof pointers>[1] = [];
  for (const [name, node] of Object.entries(locals)) if (node) marks.push({ name, box: nodes.get(identity(node)), side: "below", tone: "current" });
  pointers(scene, marks);

  const strips = [
    strip(label, `${key} % ${BUCKETS} = ${key % BUCKETS}`, [key], "current"),
    strip("Returned", context.result === null ? "not yet" : "by the call", context.result === null ? [] : [context.result], "found"),
  ];
  return {
    scene,
    description: `Hash table with ${keys} keys in ${BUCKETS} buckets. ${table.map((first, bucket) => {
      const chain: number[] = [];
      for (let node = first; node; node = node.next) chain.push(node.key);
      return `Bucket ${bucket}: ${chain.join(", ") || "empty"}.`;
    }).join(" ")}`,
    strips,
    count: { value: context.compared, label: "keys compared" },
  };
}

const start = (): Context => ({ bucket: null, marks: new Map(), result: null, removed: null, compared: 0 });
const args = (input: StructureInput) => [makeTable(input.values), input.value];
const tableOf = (after: Locals) => after.table ?? after.$args![0];

function run(code: CodeLine[], explain: (stop: Stopped<Locals>, context: Context) => string, label: string, names: string[]) {
  return traced<Locals, Context, StructureInput, StructureFrame>(code, {
    watch: ["table", "key", "index", ...names],
    deep: true,
    start,
    args,
    finish: () => ({}),
    explain,
    draw: (after, context) =>
      drawTable(tableOf(after), Object.fromEntries(names.map((name) => [name, after[name] as HashNode | null | undefined])), context, label, after.$args![1]),
  });
}

/** True when adding the key keeps every chain short enough to fit. */
const fits = (keys: number[]) => keys.length <= MAX_KEYS + 1 && [...Array(BUCKETS).keys()].every((bucket) => chainLength(keys, bucket) <= MAX_CHAIN);

export const hashTable = structure({
  slug: "hash-table",
  name: "Hash table",
  summary:
    "A hash turns each key into a bucket number, so finding a key only means looking in one bucket. Keys that land in the same bucket share it in a chain.",
  fact: { label: "Hash", value: `key % ${BUCKETS}` },
  legend: [
    { tone: "active", label: "Key" },
    { tone: "compare", label: "Looked at" },
    { tone: "current", label: "Added now" },
    { tone: "found", label: "The answer" },
  ],
  contents: {
    label: "Keys in the table",
    hint: `Type up to ${MAX_KEYS} different whole numbers from 1 to 99. Each goes in bucket key % ${BUCKETS}, at the front of the chain there. A chain can hold ${MAX_CHAIN}.`,
    min: 0,
    max: MAX_KEYS,
    unique: true,
  },
  // 15, 22 and 8 all land in bucket 1, so there is a chain to walk.
  sample: { values: [15, 9, 22, 30, 41, 8, 12], value: 29, index: 0 },
  operations: [
    {
      id: "insert",
      label: "Insert",
      verb: "Insert",
      fields: [{ name: "value", label: "Key" }],
      time: { best: "O(1)", worst: "O(n)" },
      adapt: (input) => ({ ...input, value: 29 }),
      variants: [{ id: "iterative", label: "Iterative", space: "O(1)", code: insert, run: run(insert, explainInsert, "Inserting", ["node"]) }],
    },
    {
      id: "search",
      label: "Search",
      verb: "Search",
      fields: [{ name: "value", label: "Key" }],
      time: { best: "O(1)", worst: "O(n)" },
      adapt: (input) => ({ ...input, value: input.values[input.values.length > 2 ? 2 : 0] ?? 1 }),
      variants: [{ id: "iterative", label: "Iterative", space: "O(1)", code: search, run: run(search, explainSearch, "Looking for", ["node"]) }],
    },
    {
      id: "delete",
      label: "Delete",
      verb: "Delete",
      fields: [{ name: "value", label: "Key" }],
      time: { best: "O(1)", worst: "O(n)" },
      adapt: (input) => ({ ...input, value: input.values[0] ?? 1 }),
      variants: [{ id: "iterative", label: "Iterative", space: "O(1)", code: remove, run: run(remove, explainRemove, "Deleting", ["node", "prev"]) }],
    },
  ],
  check: ({ values, value }, operation) => {
    if (value < 1 || value > 99) return { field: "value", message: "Use a key from 1 to 99." };
    if (!fits(values)) return { field: "values", message: `A bucket would hold more than ${MAX_CHAIN} keys, which won't fit. Try keys with different remainders.` };
    if (operation === "insert" && !values.includes(value) && !fits([...values, value])) {
      return { field: "value", message: `Bucket ${value % BUCKETS} is full here. Try a key with a different remainder.` };
    }
    return null;
  },
  random: (operation) => {
    for (;;) {
      const values = randomDistinct(randomInt(5, 10));
      if (!fits(values)) continue;
      const value = operation === "insert" ? missingValue(values) : Math.random() < 0.8 ? presentValue(values) : missingValue(values);
      if (operation === "insert" && !fits([...values, value])) continue;
      return { values, value, index: 0 };
    }
  },
});
