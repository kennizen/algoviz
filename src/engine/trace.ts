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

  const result = new Function("__pause", `${source}\nreturn ${entry};`) as Compiled;
  forCode.set(key, result);
  return result;
}

/**
 * Runs the listing itself and records a stop before every line that does work.
 *
 * Because the shown code is what runs, the highlighted line can never drift
 * from the animation. Arrays are copied at each stop, so later lines cannot
 * change an earlier snapshot.
 */
export function traceListing(code: CodeLine[], watch: string[], args: unknown[], maxStops = 10_000) {
  const stops: Stop[] = [];
  const pause: Pause = (line, read) => {
    if (stops.length >= maxStops) throw new Error(`Went past ${maxStops} steps. Is there an infinite loop?`);
    const locals = read();
    for (const name of Object.keys(locals)) {
      const value = locals[name];
      if (Array.isArray(value)) locals[name] = [...value];
    }
    stops.push({ line, locals });
    return true;
  };
  const returned = compile(code, watch)(pause)(...args);
  return { stops, returned };
}
