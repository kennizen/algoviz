import { useState, type FormEvent } from "react";
import type { SearchInput as Input } from "@/algorithms/sort-frame";
import { MAX_ITEMS, MAX_VALUE, parseNumbers, parseTarget } from "@/engine/parse-numbers";
import { InfoHint } from "./info-hint";
import { Tooltip } from "./tooltip";

/** Random picks between this many and MAX_ITEMS numbers. */
const MIN_RANDOM_ITEMS = 8;
/** How often Random picks a number that is in the list, so most searches succeed but some do not. */
const FOUND_CHANCE = 0.7;

const button = "h-11 rounded-xl border border-line bg-surface px-4 text-sm font-medium transition-colors hover:border-muted";
const field = "h-11 w-full rounded-xl border border-line bg-surface px-3 font-mono text-base aria-invalid:border-danger sm:text-sm";

const ascending = (list: number[]) => [...list].sort((a, b) => a - b);

function randomInput(): Input {
  const count = MIN_RANDOM_ITEMS + Math.floor(Math.random() * (MAX_ITEMS - MIN_RANDOM_ITEMS + 1));
  const list = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * MAX_VALUE));
  if (Math.random() < FOUND_CHANCE) return { list, target: list[Math.floor(Math.random() * count)] };
  let target = 1 + Math.floor(Math.random() * MAX_VALUE);
  while (list.includes(target)) target = 1 + Math.floor(Math.random() * MAX_VALUE);
  return { list, target };
}

interface Props {
  initial: Input;
  /** Sorts the numbers before searching, for searches that need a sorted list. The box then shows them sorted. */
  sortFirst: boolean;
  onSubmit: (input: Input) => void;
}

export function SearchInput({ initial, sortFirst, onSubmit }: Props) {
  const [listText, setListText] = useState(initial.list.join(", "));
  const [targetText, setTargetText] = useState(String(initial.target));
  const [error, setError] = useState<{ field: "list" | "target"; message: string } | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const list = parseNumbers(listText);
    if (!list.ok) return setError({ field: "list", message: list.error });
    const target = parseTarget(targetText);
    if (!target.ok) return setError({ field: "target", message: target.error });
    setError(null);
    const values = sortFirst ? ascending(list.values) : list.values;
    if (sortFirst) setListText(values.join(", "));
    onSubmit({ list: values, target: target.value });
  };

  const shuffle = () => {
    const random = randomInput();
    const next = sortFirst ? { ...random, list: ascending(random.list) } : random;
    setListText(next.list.join(", "));
    setTargetText(String(next.target));
    setError(null);
    onSubmit(next);
  };

  const describedBy = (name: "list" | "target", hint: string) => (error?.field === name ? `${hint} search-error` : hint);

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-[1_1_16rem]">
          <div className="relative mb-1.5 flex items-center gap-1">
            <label htmlFor="numbers" className="text-sm font-medium">
              Numbers to search
            </label>
            <InfoHint label="How to enter numbers" id="numbers-hint" anchor="parent" side="top">
              Type 2 to {MAX_ITEMS} whole numbers from 1 to {MAX_VALUE}, in any order. Separate them with commas or spaces,
              like 5, 3, 8. Then type the number to find.
              {sortFirst && " The numbers are sorted before the search starts, because this search needs a sorted list."}
            </InfoHint>
          </div>
          <input
            id="numbers"
            value={listText}
            onChange={(e) => setListText(e.target.value)}
            aria-invalid={error?.field === "list"}
            aria-describedby={describedBy("list", "numbers-hint")}
            autoComplete="off"
            className={field}
          />
        </div>
        <div className="w-24">
          <label htmlFor="target" className="mb-1.5 block text-sm font-medium">
            Find
          </label>
          <input
            id="target"
            inputMode="numeric"
            value={targetText}
            onChange={(e) => setTargetText(e.target.value)}
            aria-invalid={error?.field === "target"}
            aria-describedby={describedBy("target", "numbers-hint")}
            autoComplete="off"
            className={field}
          />
        </div>
        <Tooltip label="Search the numbers you typed" align="start">
          <button type="submit" className={button}>Search</button>
        </Tooltip>
        <Tooltip label={`Search ${MIN_RANDOM_ITEMS} to ${MAX_ITEMS} random numbers for a random one`} align="end">
          <button type="button" className={button} onClick={shuffle}>Random</button>
        </Tooltip>
      </div>
      {error && <p id="search-error" role="alert" className="mt-2 text-sm text-danger">{error.message}</p>}
    </form>
  );
}
