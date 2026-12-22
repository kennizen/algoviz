import { useState, type FormEvent } from "react";
import { buildTree, MAX_TREE_DEPTH, MAX_TREE_NODES, treeDepth, type TreeInput as Input } from "@/algorithms/tree";
import { MAX_VALUE, parseNumbers, parseTarget } from "@/engine/parse-numbers";
import { InfoHint } from "./info-hint";
import { Tooltip } from "./tooltip";

/** Random picks between this many and MAX_TREE_NODES numbers. */
const MIN_RANDOM_NODES = 7;
const RANDOM_LIMIT = 12;

const button = "h-11 rounded-xl border border-line bg-surface px-4 text-sm font-medium transition-colors hover:border-muted";

/** Why the numbers won't make a tree that fits, or null when they will. */
function problem(values: number[]): string | null {
  if (values.length > MAX_TREE_NODES) return `Use at most ${MAX_TREE_NODES} numbers. You entered ${values.length}.`;
  const repeat = values.find((value, n) => values.indexOf(value) !== n);
  if (repeat !== undefined) return `${repeat} is in the list twice. Each number can go in the tree once.`;
  if (treeDepth(buildTree(values)) > MAX_TREE_DEPTH) {
    return `These numbers make a tree more than ${MAX_TREE_DEPTH} levels deep, which won't fit. Try putting a middle value first.`;
  }
  return null;
}

/** Why the value can't be added to the tree, or null when it can. A value already there is fine: nothing changes. */
function insertProblem(values: number[], insert: number): string | null {
  if (values.includes(insert)) return null;
  if (values.length + 1 > MAX_TREE_NODES) return `The tree can hold at most ${MAX_TREE_NODES} numbers, so there is no room to add ${insert}.`;
  if (treeDepth(buildTree([...values, insert])) > MAX_TREE_DEPTH) {
    return `Adding ${insert} would make the tree more than ${MAX_TREE_DEPTH} levels deep, which won't fit. Try another value.`;
  }
  return null;
}

/** A value to add that fits the tree. Now and then one that is already there, to show that nothing changes. */
function randomInsert(values: number[]): number {
  if (Math.random() < 0.15) return values[Math.floor(Math.random() * values.length)];
  for (;;) {
    const value = 1 + Math.floor(Math.random() * MAX_VALUE);
    if (!values.includes(value) && !insertProblem(values, value)) return value;
  }
}

/** Random distinct numbers, in an order that keeps the tree low: each part starts from a value near its middle. */
function randomInput(): Input {
  for (;;) {
    const count = MIN_RANDOM_NODES + Math.floor(Math.random() * (RANDOM_LIMIT - MIN_RANDOM_NODES + 1));
    const pool = new Set<number>();
    while (pool.size < count) pool.add(1 + Math.floor(Math.random() * MAX_VALUE));
    const sorted = [...pool].sort((a, b) => a - b);
    const order: number[] = [];
    const pick = (from: number, to: number) => {
      if (from > to) return;
      const third = Math.floor((to - from) / 3);
      const middle = from + third + Math.floor(Math.random() * (to - from - 2 * third + 1));
      order.push(sorted[middle]);
      pick(from, middle - 1);
      pick(middle + 1, to);
    };
    pick(0, sorted.length - 1);
    if (!problem(order)) return { values: order };
  }
}

interface Props {
  initial: Input;
  /** True when the algorithm adds a value, so the form asks for one. */
  inserts: boolean;
  onSubmit: (input: Input) => void;
}

const field = "h-11 w-full rounded-xl border border-line bg-surface px-3 font-mono text-base aria-invalid:border-danger sm:text-sm";

export function TreeInput({ initial, inserts, onSubmit }: Props) {
  const [text, setText] = useState(initial.values.join(", "));
  const [insertText, setInsertText] = useState(String(initial.insert ?? ""));
  const [error, setError] = useState<{ field: "values" | "insert"; message: string } | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = parseNumbers(text);
    if (!result.ok) return setError({ field: "values", message: result.error });
    const why = problem(result.values);
    if (why) return setError({ field: "values", message: why });
    if (!inserts) {
      setError(null);
      return onSubmit({ values: result.values });
    }
    const insert = parseTarget(insertText);
    if (!insert.ok) return setError({ field: "insert", message: insert.error.replace("number to find", "number to add") });
    const cannot = insertProblem(result.values, insert.value);
    if (cannot) return setError({ field: "insert", message: cannot });
    setError(null);
    onSubmit({ values: result.values, insert: insert.value });
  };

  const shuffle = () => {
    const next = randomInput();
    const insert = inserts ? randomInsert(next.values) : undefined;
    setText(next.values.join(", "));
    if (insert !== undefined) setInsertText(String(insert));
    setError(null);
    onSubmit({ ...next, insert });
  };

  const describedBy = (name: "values" | "insert") => (error?.field === name ? "tree-hint tree-error" : "tree-hint");

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-[1_1_16rem]">
          <div className="relative mb-1.5 flex items-center gap-1">
            <label htmlFor="tree-values" className="text-sm font-medium">
              Numbers to put in the tree
            </label>
            <InfoHint label="How the tree is built" id="tree-hint" anchor="parent" side="top">
              Type 2 to {MAX_TREE_NODES} different whole numbers from 1 to {MAX_VALUE}. They go into a binary search tree in
              that order: smaller values go left, bigger ones go right. The tree can be {MAX_TREE_DEPTH} levels deep.
              {inserts && " Insert is the number to add to the tree."}
            </InfoHint>
          </div>
          <input
            id="tree-values"
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-invalid={error?.field === "values"}
            aria-describedby={describedBy("values")}
            autoComplete="off"
            className={field}
          />
        </div>
        {inserts && (
          <div className="w-24">
            <label htmlFor="tree-insert" className="mb-1.5 block text-sm font-medium">
              Insert
            </label>
            <input
              id="tree-insert"
              inputMode="numeric"
              value={insertText}
              onChange={(e) => setInsertText(e.target.value)}
              aria-invalid={error?.field === "insert"}
              aria-describedby={describedBy("insert")}
              autoComplete="off"
              className={field}
            />
          </div>
        )}
        <Tooltip label={inserts ? "Add the number to the tree you typed" : "Build the tree from the numbers you typed"} align="start">
          <button type="submit" className={button}>{inserts ? "Insert" : "Build tree"}</button>
        </Tooltip>
        <Tooltip label={`Build a tree from ${MIN_RANDOM_NODES} to ${RANDOM_LIMIT} random numbers${inserts ? " and pick a number to add" : ""}`} align="end">
          <button type="button" className={button} onClick={shuffle}>Random</button>
        </Tooltip>
      </div>
      {error && <p id="tree-error" role="alert" className="mt-2 text-sm text-danger">{error.message}</p>}
    </form>
  );
}
