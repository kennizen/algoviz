import { useState, type FormEvent } from "react";
import type { FieldSpec, InputProblem, StructureAlgorithm, StructureInput as Input } from "@/algorithms/structure";
import { MAX_VALUE } from "@/engine/parse-numbers";
import { InfoHint } from "./info-hint";
import { Tooltip } from "./tooltip";

const button = "h-11 rounded-xl border border-line bg-surface px-4 text-sm font-medium transition-colors hover:border-muted";
const field = "h-11 w-full rounded-xl border border-line bg-surface px-3 font-mono text-base aria-invalid:border-danger sm:text-sm";

type Read<T> = { ok: true; value: T } | { ok: false; message: string };

/** Reads "5, 3 8" into numbers from 1 to 99. Unlike the sorts, a structure may start empty. */
function readNumbers(text: string, { min, max, unique }: StructureAlgorithm["contents"]): Read<number[]> {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (parts.length < min) return { ok: false, message: `Enter at least ${min} number${min === 1 ? "" : "s"}.` };
  if (parts.length > max) return { ok: false, message: `Use at most ${max} numbers. You entered ${parts.length}.` };
  const values: number[] = [];
  for (const part of parts) {
    const value = Number(part);
    if (!/^\d+$/.test(part) || value < 1 || value > MAX_VALUE) {
      return { ok: false, message: `"${part}" won't work. Use whole numbers from 1 to ${MAX_VALUE}.` };
    }
    if (unique && values.includes(value)) return { ok: false, message: `${value} is in the list twice. Each number can go in once.` };
    values.push(value);
  }
  return { ok: true, value: values };
}

function readNumber(text: string, label: string): Read<number> {
  const part = text.trim();
  if (!/^\d+$/.test(part)) return { ok: false, message: `Enter a whole number for ${label.toLowerCase()}.` };
  return { ok: true, value: Number(part) };
}

interface Props {
  structure: StructureAlgorithm;
  /** The input now playing. The form starts from it. */
  current: Input;
  operation: string;
  onSubmit: (input: Input) => void;
}

/** The form under a data structure: what is in it, the operation's numbers, and the buttons to run it. */
export function StructureInput({ structure, current, operation, onSubmit }: Props) {
  const { contents } = structure;
  const chosen = structure.operations.find((o) => o.id === operation) ?? structure.operations[0];
  const fields: FieldSpec[] = chosen.fields;

  const textOf = (input: Input) => input.values.join(", ");
  const [text, setText] = useState(textOf(current));
  const [numbers, setNumbers] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.name, String(current[f.name] ?? "")])),
  );
  const [error, setError] = useState<InputProblem | null>(null);

  const fail = (problem: InputProblem) => setError(problem);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Input = { ...current };
    const values = readNumbers(text, contents);
    if (!values.ok) return fail({ field: "values", message: values.message });
    next.values = values.value;
    for (const f of fields) {
      const read = readNumber(numbers[f.name] ?? "", f.label);
      if (!read.ok) return fail({ field: f.name, message: read.message });
      next[f.name] = read.value;
    }
    const problem = structure.check(next, operation);
    if (problem) return fail(problem);
    setError(null);
    onSubmit(next);
  };

  const shuffle = () => {
    const next = structure.random(operation);
    setText(textOf(next));
    setNumbers(Object.fromEntries(fields.map((f) => [f.name, String(next[f.name] ?? "")])));
    setError(null);
    onSubmit(next);
  };

  const describedBy = (name: string) => (error?.field === name ? "structure-hint structure-error" : "structure-hint");

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-[1_1_14rem]">
          <div className="relative mb-1.5 flex items-center gap-1">
            <label htmlFor="structure-values" className="text-sm font-medium">
              {contents.label}
            </label>
            <InfoHint label="What you can type" id="structure-hint" anchor="parent" side="top">
              {contents.hint}
            </InfoHint>
          </div>
          <input
            id="structure-values"
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-invalid={error?.field === "values"}
            aria-describedby={describedBy("values")}
            autoComplete="off"
            className={field}
          />
        </div>
        {fields.map((f) => (
          <div key={f.name} className="w-24">
            <label htmlFor={`structure-${f.name}`} className="mb-1.5 block truncate text-sm font-medium">
              {f.label}
            </label>
            <input
              id={`structure-${f.name}`}
              inputMode="numeric"
              value={numbers[f.name] ?? ""}
              onChange={(e) => setNumbers((was) => ({ ...was, [f.name]: e.target.value }))}
              aria-invalid={error?.field === f.name}
              aria-describedby={describedBy(f.name)}
              autoComplete="off"
              className={field}
            />
          </div>
        ))}
        <Tooltip label={`${chosen.verb} on what you typed`} align="start">
          <button type="submit" className={button}>
            {chosen.verb}
          </button>
        </Tooltip>
        <Tooltip label="Start from random values" align="end">
          <button type="button" className={button} onClick={shuffle}>
            Random
          </button>
        </Tooltip>
      </div>
      {error && (
        <p id="structure-error" role="alert" className="mt-2 text-sm text-danger">
          {error.message}
        </p>
      )}
    </form>
  );
}
