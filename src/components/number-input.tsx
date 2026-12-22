import { useState, type FormEvent } from "react";
import { MAX_ITEMS, MAX_VALUE, parseNumbers } from "@/engine/parse-numbers";
import { InfoHint } from "./info-hint";
import { Tooltip } from "./tooltip";

/** Random picks between this many and MAX_ITEMS numbers. */
const MIN_RANDOM_ITEMS = 8;

const button = "h-11 rounded-xl border border-line bg-surface px-4 text-sm font-medium transition-colors hover:border-muted";

interface Props {
  initial: number[];
  /** The biggest number allowed. Counting sort keeps it small. */
  maxValue?: number;
  onSubmit: (values: number[]) => void;
}

export function NumberInput({ initial, maxValue = MAX_VALUE, onSubmit }: Props) {
  const [text, setText] = useState(initial.join(", "));
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = parseNumbers(text, maxValue);
    setError(result.ok ? null : result.error);
    if (result.ok) onSubmit(result.values);
  };

  const shuffle = () => {
    const count = MIN_RANDOM_ITEMS + Math.floor(Math.random() * (MAX_ITEMS - MIN_RANDOM_ITEMS + 1));
    const values = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * maxValue));
    setText(values.join(", "));
    setError(null);
    onSubmit(values);
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="relative mb-1.5 flex items-center gap-1">
        <label htmlFor="numbers" className="text-sm font-medium">
          Numbers to sort
        </label>
        <InfoHint label="How to enter numbers" id="numbers-hint" anchor="parent" side="top">
          Type 2 to {MAX_ITEMS} whole numbers from 1 to {maxValue}. Separate them with commas or spaces, like 5, 3, 8.
        </InfoHint>
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          id="numbers"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-invalid={error !== null}
          aria-describedby={error ? "numbers-hint numbers-error" : "numbers-hint"}
          autoComplete="off"
          className="h-11 min-w-0 flex-[1_1_16rem] rounded-xl border border-line bg-surface px-3 font-mono text-base aria-invalid:border-danger sm:text-sm"
        />
        <Tooltip label="Sort the numbers you typed" align="start">
          <button type="submit" className={button}>Sort these</button>
        </Tooltip>
        <Tooltip label={`Sort ${MIN_RANDOM_ITEMS} to ${MAX_ITEMS} random numbers`} align="end">
          <button type="button" className={button} onClick={shuffle}>Random</button>
        </Tooltip>
      </div>
      {error && <p id="numbers-error" role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </form>
  );
}
