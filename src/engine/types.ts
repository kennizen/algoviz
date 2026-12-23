/** One frame of an algorithm: what to draw, which code line ran, and why. */
export interface Step<State> {
  /** A snapshot. It must not share mutable references with later steps. */
  state: State;
  /** The id of the code line that ran. */
  line: string;
  note: string;
}

export interface CodeLine {
  /** Steps point at this id, so editing the listing never breaks highlighting. */
  id?: string;
  text: string;
}

/** One way to write the algorithm, such as iterative or recursive. */
export interface Variant<Input, State> {
  id: string;
  label: string;
  /** Extra memory. It lives here because recursion adds a call stack. */
  space: string;
  code: CodeLine[];
  run: (input: Input) => Generator<Step<State>, void, void>;
}

export interface Algorithm<Input, State> {
  slug: string;
  name: string;
  summary: string;
  time: { best: string; worst: string };
  variants: Variant<Input, State>[];
}

/**
 * One thing a data structure can do, such as push or pop. Each operation has its own listings,
 * and its own cost.
 */
export interface Operation<Input, State> {
  id: string;
  label: string;
  time: { best: string; worst: string };
  variants: Variant<Input, State>[];
  /** Fits the input to this operation when the page switches to it, such as picking a value that is there to delete. */
  adapt?: (input: Input) => Input;
}
