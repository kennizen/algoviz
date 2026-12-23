import { describe, expect, it } from "vitest";
import { findCycle, parseEdges } from "@/engine/parse-graph";
import { record } from "@/engine/record";
import { outgoing, type GraphInput } from "../graph-frame";
import { expectBareBones, expectFitsPanel, randomGraphs, runListing, seededRandom } from "./test-helpers";
import { topologicalSort } from "../topological-sort";

const random = seededRandom(20261226);
const inputs: GraphInput[] = [topologicalSort.sample!, { nodeCount: 2, edges: [[1, 0]], start: 0 }, ...randomGraphs(random, 40, { directed: true, acyclic: true })];

/** True when every edge points from earlier to later in the order, and the order holds each node once. */
function isTopological(order: number[], { nodeCount, edges }: GraphInput) {
  if (order.length !== nodeCount || new Set(order).size !== nodeCount) return false;
  const place = new Map(order.map((node, n) => [node, n]));
  return edges.every(([a, b]) => place.get(a)! < place.get(b)!);
}

/** The textbook orders, to check the exact one each listing gives. Neighbours are taken smallest first. */
function expectedKahn(input: GraphInput) {
  const graph = outgoing(input);
  const incoming = new Array<number>(input.nodeCount).fill(0);
  for (const [, b] of input.edges) incoming[b]++;
  const queue = incoming.flatMap((count, node) => (count === 0 ? [node] : []));
  const order: number[] = [];
  while (queue.length > 0) {
    const node = queue.shift()!;
    order.push(node);
    for (const next of graph[node]) if (--incoming[next] === 0) queue.push(next);
  }
  return order;
}

function expectedDepthFirst(input: GraphInput) {
  const graph = outgoing(input);
  const seen = new Set<number>();
  const finished: number[] = [];
  const visit = (node: number) => {
    seen.add(node);
    for (const next of graph[node]) if (!seen.has(next)) visit(next);
    finished.push(node);
  };
  for (let node = 0; node < input.nodeCount; node++) if (!seen.has(node)) visit(node);
  return finished.reverse();
}

const expected = { iterative: expectedKahn, recursive: expectedDepthFirst };

describe.each(topologicalSort.variants)("topological sort, $id", (variant) => {
  const textbook = expected[variant.id as keyof typeof expected];

  it("ends with an order where every edge points forward, the textbook one", () => {
    for (const input of inputs) {
      const last = record(variant, input).at(-1)!.state;
      expect(last.order).toEqual(textbook(input));
      expect(isTopological(last.order, input)).toBe(true);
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

  it("shows code that really sorts", () => {
    const shown = runListing<[number[][]], number[]>(variant.code);
    for (const input of inputs) expect(shown(outgoing(input))).toEqual(textbook(input));
  });
});

it("Kahn's algorithm starts with every node nothing points into", () => {
  const steps = record(topologicalSort.variants[0], topologicalSort.sample!);
  const ready = steps.find((s) => s.line === "makeOrder")!.state;
  expect(ready.strips![0].items).toEqual([0, 7]);
  // Each node shows how many edges still point into it.
  expect(ready.nodes.map((node) => node.note)).toEqual(["in 0", "in 1", "in 1", "in 2", "in 2", "in 2", "in 1", "in 0"]);
});

it("the depth-first version lists finished nodes, then reads them backwards", () => {
  const last = record(topologicalSort.variants[1], topologicalSort.sample!).at(-1)!.state;
  expect(last.strips!.map((strip) => strip.label)).toEqual(["Order", "Finished"]);
  expect(last.strips![0].items).toEqual([...last.strips![1].items].reverse());
});

describe("directed edges", () => {
  it("are written with an arrow", () => {
    expect(parseEdges("0>1, 2->1", 10, { directed: true })).toEqual({ ok: true, nodeCount: 3, edges: [[0, 1], [2, 1]], weights: [] });
    expect(parseEdges("0-1", 10, { directed: true })).toMatchObject({ ok: false, error: expect.stringContaining("0>1") });
    expect(parseEdges("0>1, 1>0", 10, { directed: true })).toMatchObject({ ok: false, error: expect.stringContaining("on top of each other") });
  });

  it("can have negative weights where the algorithm allows them", () => {
    expect(parseEdges("0>1:-2", 10, { directed: true, weighted: true, negative: true })).toMatchObject({ ok: true, weights: [-2] });
    expect(parseEdges("0>1:-2", 10, { directed: true, weighted: true })).toMatchObject({ ok: false, error: expect.stringContaining("1 to 9") });
  });

  it("are checked for loops", () => {
    expect(findCycle(3, [[0, 1], [1, 2]])).toBeNull();
    expect(findCycle(3, [[0, 1], [1, 2], [2, 0]])).toEqual([0, 1, 2, 0]);
  });
});
