import type { Step, Variant } from "./types";

const MAX_STEPS = 10_000;

/**
 * Runs an algorithm to the end and keeps every step.
 *
 * Recording up front is what makes stepping backwards and scrubbing trivial:
 * the player only ever moves an index. The cap turns an accidental infinite
 * loop into an error instead of a frozen tab.
 */
export function record<Input, State>(
  variant: Pick<Variant<Input, State>, "run">,
  input: Input,
  maxSteps = MAX_STEPS,
): Step<State>[] {
  const steps: Step<State>[] = [];
  for (const step of variant.run(input)) {
    if (steps.length >= maxSteps) {
      throw new Error(`Went past ${maxSteps} steps. Is there an infinite loop?`);
    }
    steps.push(step);
  }
  return steps;
}
