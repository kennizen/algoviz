import type { CodeLine, Step } from "@/engine/types";
import { traceListing, type Locals } from "@/engine/trace";
import type { Item, SortFrame } from "./sort-frame";

/** A value the listing can compare with < and >, that still keeps its identity as it moves. */
function traceable(input: number[]): Item[] {
  return input.map((value, id) => ({
    id,
    value,
    valueOf() {
      return this.value;
    },
  }));
}

export interface Stopped<L> {
  /** The id of the line that runs in this step. */
  id: string;
  /** The variables just before the line runs. */
  before: L;
  /** The variables just after it runs, which is what the step shows. */
  after: L;
}

interface Explainer<L, Context, Input, Frame> {
  /** The listing's variables to watch. */
  watch: string[];
  start: (input: Input) => Context;
  /** The arguments the listing is called with. By default, the list as values that keep their identity. */
  args?: (input: Input) => unknown[];
  /** The variables the last step shows, from what the listing returned. By default, the returned list. */
  finish?: (returned: unknown, input: Input) => L;
  /** Copy the watched values and the arguments all the way down at every stop. Data structures need it. */
  deep?: boolean;
  /** Updates the context for this line and says, in one plain sentence, what it did. */
  explain: (stop: Stopped<L>, context: Context) => string;
  /** The picture after the line has run. */
  draw: (after: L, context: Context) => Frame;
}

/**
 * Turns a listing into steps, one for every line that runs, in the order a debugger would show them.
 * Each step highlights the line that just ran, with the bars showing what it changed.
 */
export function traced<L extends Locals, Context, Input = number[], Frame = SortFrame>(
  code: CodeLine[],
  explainer: Explainer<L, Context, Input, Frame>,
) {
  return function* run(input: Input): Generator<Step<Frame>, void, void> {
    const args = explainer.args ? explainer.args(input) : [traceable(input as unknown as number[])];
    const { stops, returned, end } = traceListing(code, explainer.watch, args, { deep: explainer.deep });
    const fromReturn = explainer.finish ? explainer.finish(returned, input) : ({ list: returned } as unknown as L);
    // A deep trace also knows the structure as the listing left it, as $args, and its answer, as $returned.
    const finished = end ? ({ ...fromReturn, ...end } as L) : fromReturn;
    const context = explainer.start(input);

    for (let n = 0; n < stops.length; n++) {
      const id = code[stops[n].line].id;
      if (!id) throw new Error(`Line ${stops[n].line + 1} runs but has no id: "${code[stops[n].line].text.trim()}"`);
      const before = stops[n].locals as L;
      const after = (stops[n + 1]?.locals as L | undefined) ?? finished;
      const note = explainer.explain({ id, before, after }, context);
      yield { line: id, note, state: explainer.draw(after, context) };
    }
  };
}
