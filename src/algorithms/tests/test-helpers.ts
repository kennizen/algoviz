import { expect } from "vitest";
import type { CodeLine } from "@/engine/types";
import { MAX_NODES, NEARBY, type GraphInput } from "../graph-frame";

/** A seeded random number generator (Park-Miller), so every run tests the same lists. */
export function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

/** Loops, ifs, indexing and .length only, so the listing carries to any language. Math.floor stands in for integer division. */
export function expectBareBones(code: CodeLine[]) {
  const source = code.map((line) => line.text).join("\n");
  expect(source).not.toMatch(/\.(slice|push|pop|shift|unshift|splice|concat|map|filter|forEach|reduce|sort|fill|join|indexOf|includes|find|findIndex)\(/);
  expect(source).not.toMatch(/\.\.\.|\?\?|=>|Array\.|Math\.(min|max)/);
  expect(source).not.toMatch(/function \w+\([^)]*=/);
}

/** The widest line the code panel shows without scrolling sideways. */
export const MAX_LINE_LENGTH = 56;

/** Every line fits the code panel, so nobody has to scroll sideways to read it. */
export function expectFitsPanel(code: CodeLine[]) {
  const long = code.map((line) => line.text).filter((text) => text.length > MAX_LINE_LENGTH);
  expect(long).toEqual([]);
}

/** The listing's own entry function, run as plain JavaScript. */
export function runListing<Args extends unknown[], Result>(code: CodeLine[]) {
  const source = code.map((line) => line.text).join("\n");
  const entry = /function (\w+)/.exec(source)![1];
  return new Function(`${source}; return ${entry};`)() as (...args: Args) => Result;
}

/** Random graphs for the tests, from the same nearby pairs the page's Random uses. */
export function randomGraphs(
  random: () => number,
  count: number,
  { directed = false, acyclic = false, negative = false, maxNodes = MAX_NODES }: { directed?: boolean; acyclic?: boolean; negative?: boolean; maxNodes?: number } = {},
): GraphInput[] {
  return Array.from({ length: count }, (_, n) => {
    const nodeCount = 2 + (n % (maxNodes - 1));
    const usable = NEARBY.filter(([a, b]) => a < nodeCount && b < nodeCount);
    const chosen = usable.filter(() => random() < 0.5);
    let edges: [number, number][] = chosen.length > 0 ? chosen : [[0, 1]];
    if (directed) {
      // Point edges from earlier to later in a random order of the nodes, so there is no loop. Then maybe turn one round.
      const rank = Array.from({ length: nodeCount }, () => random());
      edges = edges.map(([a, b]) => (rank[a] < rank[b] ? [a, b] : [b, a]));
      if (!acyclic && random() < 0.6) {
        const at = Math.floor(random() * edges.length);
        edges[at] = [edges[at][1], edges[at][0]];
      }
    }
    const used = Math.max(...edges.flat()) + 1;
    const weights = edges.map(() => (negative && random() < 0.3 ? 0 - Math.floor(random() * 4) : 1 + Math.floor(random() * 9)));
    return { nodeCount: used, edges, weights, start: Math.floor(random() * used) };
  });
}
