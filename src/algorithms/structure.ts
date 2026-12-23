import type { Operation } from "@/engine/types";
import type { StructureFrame } from "./scene";
import type { PageAlgorithm } from "./sort-frame";

/**
 * What a data structure page starts from: what is in the structure, and the operation's arguments.
 * Each page uses the parts it needs and labels them in its own words.
 */
export interface StructureInput {
  /** What is in the structure, in the order it went in. */
  values: number[];
  /** The operation's value, such as the number to push or the key to find. */
  value: number;
  /** The operation's second number, such as the index to insert at. */
  index: number;
}

/** A number the form asks for. */
export interface FieldSpec {
  name: "value" | "index";
  label: string;
}

export interface StructureOperation extends Operation<StructureInput, StructureFrame> {
  /** What the run button says, such as "Push". */
  verb: string;
  /** The numbers this operation needs, besides what is in the structure. */
  fields: FieldSpec[];
}

/** A form error, with the field to mark. */
export interface InputProblem {
  field: "values" | "value" | "index";
  message: string;
}

export interface StructureAlgorithm extends Omit<PageAlgorithm<StructureInput, StructureFrame>, "operations"> {
  operations: StructureOperation[];
  /** How the form asks for what is in the structure. */
  contents: {
    label: string;
    /** The hint beside the label, in one or two sentences. */
    hint: string;
    /** The fewest values the structure may start with. */
    min: number;
    /** The most values the structure may start with. */
    max: number;
    /** True when a value can be in the structure only once. */
    unique?: boolean;
  };
  /** One more fact for the page's header. */
  fact: { label: string; value: string };
  /** What the page starts with. */
  sample: StructureInput;
  /** Why the input won't work for this operation, or null when it will. */
  check: (input: StructureInput, operation: string) => InputProblem | null;
  /** A random input that works for this operation. */
  random: (operation: string) => StructureInput;
}

/** Keeps a structure's sample and operations in step with the fields every page needs. */
export function structure(
  definition: Omit<StructureAlgorithm, "time" | "variants">,
): StructureAlgorithm {
  // The page reads time and variants from the chosen operation. These keep the shared fields filled in.
  return { ...definition, time: definition.operations[0].time, variants: definition.operations[0].variants };
}

/** A whole number from low to high, both included. */
export const randomInt = (low: number, high: number) => low + Math.floor(Math.random() * (high - low + 1));

/** count different numbers from 1 to 99, in random order. */
export function randomDistinct(count: number, high = 99): number[] {
  const pool = new Set<number>();
  while (pool.size < count) pool.add(randomInt(1, high));
  return [...pool];
}

/** A number from 1 to 99 that is not in the list. */
export function missingValue(values: number[], high = 99): number {
  for (;;) {
    const value = randomInt(1, high);
    if (!values.includes(value)) return value;
  }
}

/** A value from the list, or 1 when it is empty. */
export const presentValue = (values: number[]) => (values.length > 0 ? values[randomInt(0, values.length - 1)] : 1);
