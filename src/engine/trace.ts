import type { CodeLine } from "./types";

export type Locals = Record<string, unknown>;

/** One stop of the tracer: the listing line about to run, and the watched variables at that moment. */
export interface Stop {
  /** Index into the listing. */
  line: number;
  locals: Locals;
}

type Pause = (line: number, read: () => Locals) => true;
type Compiled = (pause: Pause) => (...args: unknown[]) => unknown;

const compiled = new WeakMap<CodeLine[], Map<string, Compiled>>();

/**
 * Adds a pause before a line, the way a debugger can stop on it.
 * Loop headers pause on every check of the condition, as a debugger does.
 * Blank lines, comments, function headers and closing braces never pause.
 */
function instrument(text: string, pause: string): string {
  const code = text.trim();
  if (!code || code.startsWith("//") || code.startsWith("function ") || /^}( else {)?$/.test(code)) return text;
  const indent = text.slice(0, text.length - text.trimStart().length);

  const forLoop = /^for \((.*?); (.*?); (.*)\) \{$/.exec(code);
  if (forLoop) return `${indent}for (${forLoop[1]}; ${pause} && (${forLoop[2]}); ${forLoop[3]}) {`;

  const whileLoop = /^while \((.*)\) \{$/.exec(code);
  if (whileLoop) return `${indent}while (${pause} && (${whileLoop[1]})) {`;

  return `${indent}${pause}; ${code}`;
}

function compile(code: CodeLine[], watch: string[]): Compiled {
  const key = watch.join(",");
  const forCode = compiled.get(code) ?? new Map<string, Compiled>();
  compiled.set(code, forCode);
  const cached = forCode.get(key);
  if (cached) return cached;

  // `typeof` is safe on names that are out of scope, so one reader works on every line.
  const read = `() => ({ ${watch.map((name) => `${name}: typeof ${name} === "undefined" ? undefined : ${name}`).join(", ")} })`;
  const source = code
    .map((line, n) => instrument(line.text, `__pause(${n}, ${read})`))
    .join("\n")
    // `var` has no temporal dead zone, so reading a variable before its line runs gives undefined, not an error.
    .replace(/\b(let|const)\b/g, "var");
  const entry = /function (\w+)/.exec(source)?.[1];
  if (!entry) throw new Error("The listing has no function to run.");

  // Every watched name is declared once around the listing. A helper function that lacks one of them then reads
  // undefined, not a browser global of the same name, such as window.top or window.parent.
  const shadows = watch.length > 0 ? `var ${watch.join(", ")};\n` : "";
  const result = new Function("__pause", `${shadows}${source}\nreturn ${entry};`) as Compiled;
  forCode.set(key, result);
  return result;
}

/** Where a deep snapshot keeps the identity of the object it copied. */
const IDENTITY = Symbol("identity");

/**
 * Which object a deep snapshot was copied from. Copies of the same object, at any stop, share it,
 * so the stage can follow a node as it moves.
 */
export function identity(copy: object): number {
  const id = (copy as { [IDENTITY]?: number })[IDENTITY];
  if (id === undefined) throw new Error("This object did not come from a deep snapshot.");
  return id;
}

/** Gives each object a number the first time a snapshot meets it, and the same number every time after. */
interface Identities {
  ids: WeakMap<object, number>;
  next: number;
}

/** Copies plain data all the way down. Two names for one object stay one object in the copy. */
function deepCopy(value: unknown, seen: Map<object, object>, identities: Identities): unknown {
  if (value === null || typeof value !== "object") return value;
  const known = seen.get(value);
  if (known) return known;
  const copy = (Array.isArray(value) ? [] : {}) as Record<string, unknown>;
  seen.set(value, copy);
  let id = identities.ids.get(value);
  if (id === undefined) {
    id = identities.next++;
    identities.ids.set(value, id);
  }
  Object.defineProperty(copy, IDENTITY, { value: id, enumerable: false });
  for (const key of Object.keys(value)) copy[key] = deepCopy((value as Record<string, unknown>)[key], seen, identities);
  return copy;
}

export interface TraceOptions {
  maxStops?: number;
  /**
   * Copy every watched value all the way down at each stop, and the arguments too, as `$args`.
   * Data structures need it: their nodes are objects that later lines change.
   */
  deep?: boolean;
}

/**
 * Runs the listing itself and records a stop before every line that does work.
 *
 * Because the shown code is what runs, the highlighted line can never drift
 * from the animation. Arrays are copied at each stop, so later lines cannot
 * change an earlier snapshot. With `deep`, everything is copied.
 */
export function traceListing(code: CodeLine[], watch: string[], args: unknown[], options: TraceOptions = {}) {
  const { maxStops = 10_000, deep = false } = options;
  const stops: Stop[] = [];
  const identities: Identities = { ids: new WeakMap(), next: 0 };
  const pause: Pause = (line, read) => {
    if (stops.length >= maxStops) throw new Error(`Went past ${maxStops} steps. Is there an infinite loop?`);
    const locals = read();
    if (deep) {
      // One map for the whole stop, so a node that two names point at is copied once.
      const seen = new Map<object, object>();
      locals.$args = deepCopy(args, seen, identities);
      for (const name of watch) locals[name] = deepCopy(locals[name], seen, identities);
    } else {
      for (const name of Object.keys(locals)) {
        const value = locals[name];
        if (Array.isArray(value)) locals[name] = [...value];
      }
    }
    stops.push({ line, locals });
    return true;
  };
  const returned = compile(code, watch)(pause)(...args);
  if (!deep) return { stops, returned };
  // What the last step shows: the arguments as the listing left them, and what it returned.
  const seen = new Map<object, object>();
  const end: Locals = { $args: deepCopy(args, seen, identities), $returned: deepCopy(returned, seen, identities) };
  return { stops, returned, end };
}
