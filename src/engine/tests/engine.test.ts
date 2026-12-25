import { describe, expect, it } from "vitest";
import { parseNumbers, parseTarget } from "../parse-numbers";
import { createPlayer } from "../player";
import { record } from "../record";
import { traceListing } from "../trace";
import type { Step } from "../types";

const steps: Step<number>[] = [0, 1, 2].map((n) => ({ state: n, line: "x", note: "" }));

describe("player", () => {
  it("plays to the end, then stops", () => {
    const p = createPlayer(steps);
    p.getState().toggle();
    p.getState().tick();
    expect(p.getState()).toMatchObject({ index: 1, playing: true });
    p.getState().tick();
    expect(p.getState()).toMatchObject({ index: 2, playing: false });
  });

  it("starts over when played from the end", () => {
    const p = createPlayer(steps);
    p.getState().seek(2);
    p.getState().toggle();
    expect(p.getState()).toMatchObject({ index: 0, playing: true });
  });

  it("pauses and stays in range when seeking", () => {
    const p = createPlayer(steps);
    p.getState().toggle();
    p.getState().seek(99);
    expect(p.getState()).toMatchObject({ index: 2, playing: false });
    p.getState().seek(-1);
    expect(p.getState().index).toBe(0);
  });
});

it("record stops a runaway algorithm", () => {
  function* run() {
    while (true) yield { state: 0, line: "x", note: "" };
  }
  expect(() => record({ run }, null, 50)).toThrow(/infinite loop/);
});

describe("parseNumbers", () => {
  it("accepts commas and spaces", () => {
    expect(parseNumbers(" 5, 3 8,")).toEqual({ ok: true, values: [5, 3, 8] });
  });
  it.each(["", "5", "1, two", "0, 1", "1, 100", "1.5, 2", "-1, 2", "1 ".repeat(17)])("rejects %j", (text) => {
    expect(parseNumbers(text).ok).toBe(false);
  });
});

describe("traceListing", () => {
  const code = [
    { text: "function count(limit) {" },
    { text: "  let total = 0;" },
    { text: "  for (let i = 0; i < limit; i++) {" },
    { text: "    total = total + 1;" },
    { text: "  }" },
    { text: "  return total;" },
    { text: "}" },
  ];

  it("stops before every line that runs, and on every loop check", () => {
    const { stops, returned } = traceListing(code, ["total", "i"], [2]);
    expect(returned).toBe(2);
    expect(stops.map((s) => s.line)).toEqual([1, 2, 3, 2, 3, 2, 5]);
  });

  it("reads variables as they were at each stop", () => {
    const { stops } = traceListing(code, ["total", "i"], [2]);
    expect(stops.map((s) => s.locals.total)).toEqual([undefined, 0, 0, 1, 1, 2, 2]);
    expect(stops[0].locals.i).toBeUndefined();
  });

  it("never reads a browser global when a helper lacks a watched name", () => {
    // In a browser, window.parent and window.top exist. A helper without its own `parent` must not see them.
    const helpers = [
      { text: "function outer(parent) {" },
      { text: "  return inner();" },
      { text: "}" },
      { text: "function inner() {" },
      { text: "  return 1;" },
      { text: "}" },
    ];
    const global = globalThis as { parent?: unknown };
    global.parent = { fromTheBrowser: true };
    try {
      const { stops } = traceListing(helpers, ["parent"], [7]);
      expect(stops.map((s) => s.locals.parent)).toEqual([7, undefined]);
    } finally {
      delete global.parent;
    }
  });
});

describe("parseTarget", () => {
  it("reads one whole number", () => {
    expect(parseTarget(" 42 ")).toEqual({ ok: true, value: 42 });
  });

  it("explains what is wrong", () => {
    expect(parseTarget("")).toMatchObject({ ok: false, error: expect.stringContaining("Enter a number") });
    expect(parseTarget("4.5")).toMatchObject({ ok: false, error: expect.stringContaining("whole number") });
    expect(parseTarget("100")).toMatchObject({ ok: false });
    expect(parseTarget("0")).toMatchObject({ ok: false });
  });
});
