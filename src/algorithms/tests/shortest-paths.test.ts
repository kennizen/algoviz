import { describe, expect, it } from "vitest";
import { record } from "@/engine/record";
import { bellmanFord } from "../bellman-ford";
import { floydWarshall } from "../floyd-warshall";
import { edgeList, type GraphInput } from "../graph-frame";
import { expectBareBones, expectFitsPanel, randomGraphs, runListing, seededRandom } from "./test-helpers";

const random = seededRandom(20261227);

/** Directed graphs with some negative edges. Some have a loop that adds up to less than 0. */
const inputs: GraphInput[] = [
  bellmanFord.sample!,
  { nodeCount: 3, edges: [[0, 1], [1, 2], [2, 0]], weights: [1, -3, 1], start: 0 },
  ...randomGraphs(random, 40, { directed: true, negative: true }),
];
const small = [floydWarshall.sample!, ...inputs.filter((input) => input.nodeCount <= floydWarshall.maxNodes!)];

/** Every pair's shortest distance using paths of at most `steps` edges, by trying them all, a different method from either listing. */
function allPairs({ nodeCount, edges, weights = [] }: GraphInput, steps = nodeCount) {
  let best = Array.from({ length: nodeCount }, (_, i) => Array.from({ length: nodeCount }, (_, j) => (i === j ? 0 : Infinity)));
  for (let step = 0; step < steps; step++) {
    const next = best.map((row) => [...row]);
    for (let i = 0; i < nodeCount; i++) {
      edges.forEach(([a, b], n) => {
        if (best[i][a] + weights[n] < next[i][b]) next[i][b] = best[i][a] + weights[n];
      });
    }
    best = next;
  }
  return best;
}

/**
 * True when the start can reach a loop that adds up to less than 0.
 * Without one, a shortest path never needs more than nodeCount - 1 edges, so one more edge can never help.
 */
function reachesNegativeLoop(input: GraphInput) {
  const distance = allPairs(input, input.nodeCount - 1)[input.start];
  return input.edges.some(([a, b], n) => distance[a] + input.weights![n] < distance[b]);
}

describe.each(bellmanFord.variants)("Bellman-Ford, $id", (variant) => {
  it("ends with each shortest distance under its node, or stops at a loop below 0", () => {
    for (const input of inputs) {
      const steps = record(variant, input);
      const last = steps.at(-1)!;
      if (reachesNegativeLoop(input)) {
        expect(last.line).toBe("loopFound");
        continue;
      }
      expect(last.line).toBe("done");
      const distances = allPairs(input)[input.start];
      expect(last.state.nodes.map((node) => node.note)).toEqual(distances.map((d) => (d === Infinity ? "∞" : String(d))));
    }
  });

  it("only points at lines that exist in the listing", () => {
    const ids = new Set(variant.code.map((line) => line.id).filter(Boolean));
    for (const input of inputs) for (const step of record(variant, input)) expect(ids).toContain(step.line);
  });

  it("shows code with no built-in helpers, so it carries to any language", () => {
    expectBareBones(variant.code);
    expectFitsPanel(variant.code);
  });

  it("shows code that really finds the distances", () => {
    const shown = runListing<[number, unknown, number], number[] | null>(variant.code);
    for (const input of inputs) {
      const result = shown(input.nodeCount, edgeList(input), input.start);
      expect(result).toEqual(reachesNegativeLoop(input) ? null : allPairs(input)[input.start]);
    }
  });
});

it("Bellman-Ford finds paths that only negative edges make shortest", () => {
  const last = record(bellmanFord.variants[0], bellmanFord.sample!).at(-1)!.state;
  expect(last.nodes.map((node) => node.note)).toEqual(["0", "5", "2", "7", "3", "3", "6", "6"]);
});

it("Bellman-Ford stops early once a round changes nothing", () => {
  const steps = record(bellmanFord.variants[0], bellmanFord.sample!);
  const rounds = steps.filter((s) => s.line === "startChanged").length;
  expect(rounds).toBeLessThan(bellmanFord.sample!.nodeCount - 1);
  expect(steps.some((s) => s.line === "settled" && s.note.includes("Stop early"))).toBe(true);
});

describe.each(floydWarshall.variants)("Floyd-Warshall, $id", (variant) => {
  it("ends with the shortest distance between every pair", () => {
    for (const input of small) {
      const last = record(variant, input).at(-1)!.state;
      const truth = allPairs(input);
      // A loop below 0 has no shortest path, and the table's numbers for it depend on the order of the work.
      if (truth.some((row, i) => row[i] < 0)) continue;
      expect(last.matrix!.values).toEqual(truth);
    }
  });

  it("only points at lines that exist in the listing", () => {
    const ids = new Set(variant.code.map((line) => line.id).filter(Boolean));
    for (const input of small) for (const step of record(variant, input)) expect(ids).toContain(step.line);
  });

  it("shows code with no built-in helpers, so it carries to any language", () => {
    expectBareBones(variant.code);
    expectFitsPanel(variant.code);
  });

  it("shows code that really finds the distances", () => {
    const shown = runListing<[number, unknown], number[][]>(variant.code);
    for (const input of small) {
      const truth = allPairs(input);
      if (truth.some((row, i) => row[i] < 0)) continue;
      expect(shown(input.nodeCount, edgeList(input))).toEqual(truth);
    }
  });

  it("marks the cell being tried and the two it adds up", () => {
    const steps = record(variant, floydWarshall.sample!);
    const trying = steps.find((s) => s.line === "tryPath" && s.state.matrix!.through === 1)!.state.matrix!;
    const [i, j] = trying.target!;
    expect(trying.parts).toEqual([[i, 1], [1, j]]);
  });
});

it("the largest Floyd-Warshall graph stays well under the step limit", () => {
  const nodeCount = floydWarshall.maxNodes!;
  const edges: [number, number][] = [];
  for (let a = 0; a < nodeCount; a++) for (let b = a + 1; b < nodeCount; b++) edges.push([a, b]);
  const steps = record(floydWarshall.variants[0], { nodeCount, edges, weights: edges.map(() => 1), start: 0 });
  expect(steps.length).toBeLessThan(2000);
});
