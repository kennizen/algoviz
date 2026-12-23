import { describe, expect, it } from "vitest";
import { parseEdges, parseStart } from "@/engine/parse-graph";
import { record } from "@/engine/record";
import { breadthFirstSearch } from "../breadth-first-search";
import { depthFirstSearch } from "../depth-first-search";
import { dijkstra } from "../dijkstra";
import { adjacency, MAX_NODES, NEARBY, weightedAdjacency, type GraphInput } from "../graph-frame";
import { expectBareBones, expectFitsPanel, runListing, seededRandom } from "./test-helpers";

const random = seededRandom(20261224);

/** Random graphs of 2 to 10 nodes, some with parts the start cannot reach. */
const inputs: GraphInput[] = [
  { nodeCount: 2, edges: [[0, 1]], start: 1 },
  { nodeCount: 8, edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [3, 7], [4, 5], [4, 7]], start: 0 },
  { nodeCount: 5, edges: [[0, 1], [3, 4]], start: 0 },
  ...Array.from({ length: 40 }, (_, n) => {
    const nodeCount = 2 + (n % (MAX_NODES - 1));
    const usable = NEARBY.filter(([a, b]) => a < nodeCount && b < nodeCount);
    const edges = usable.filter(() => random() < 0.5);
    const kept: [number, number][] = edges.length > 0 ? edges : [[0, 1]];
    const count = Math.max(...kept.flat()) + 1;
    // Weights only matter to shortest paths. The other searches ignore them.
    const weights = kept.map(() => 1 + Math.floor(random() * 9));
    return { nodeCount: count, edges: kept, weights, start: Math.floor(random() * count) };
  }),
];

/** Textbook versions to check the listings against. Neighbours are taken smallest first. */
function expectedBreadthFirst({ start, ...input }: GraphInput) {
  const graph = adjacency({ start, ...input });
  const seen = new Set([start]);
  const queue = [start];
  const order: number[] = [];
  while (queue.length > 0) {
    const node = queue.shift()!;
    order.push(node);
    for (const next of graph[node]) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return order;
}

function expectedDepthFirst({ start, ...input }: GraphInput) {
  const graph = adjacency({ start, ...input });
  const order: number[] = [];
  const explore = (node: number) => {
    order.push(node);
    for (const next of graph[node]) if (!order.includes(next)) explore(next);
  };
  explore(start);
  return order;
}

/** Shortest distances by relaxing every edge again and again, a different method from the listing's. */
function expectedDistances(input: GraphInput) {
  const distance = Array.from({ length: input.nodeCount }, () => Infinity);
  distance[input.start] = 0;
  for (let round = 0; round < input.nodeCount; round++) {
    input.edges.forEach(([a, b], n) => {
      const weight = input.weights?.[n] ?? 1;
      distance[b] = Math.min(distance[b], distance[a] + weight);
      distance[a] = Math.min(distance[a], distance[b] + weight);
    });
  }
  return distance;
}

/** Dijkstra finishes nodes nearest first. Among equals, the smaller number is found first by the scan. */
function expectedDoneOrder(input: GraphInput) {
  const distance = expectedDistances(input);
  return distance
    .map((d, node) => ({ d, node }))
    .filter(({ d }) => d !== Infinity)
    .sort((a, b) => a.d - b.d || a.node - b.node)
    .map(({ node }) => node);
}

const expected = {
  [breadthFirstSearch.slug]: expectedBreadthFirst,
  [depthFirstSearch.slug]: expectedDepthFirst,
  [dijkstra.slug]: expectedDoneOrder,
};
/** The searches. Other graph algorithms answer other questions, and have their own tests. */
const searches = [breadthFirstSearch, depthFirstSearch, dijkstra];
const all = searches.flatMap((graph) => graph.variants.map((variant) => ({ name: `${graph.name}, ${variant.id}`, graph, variant })));

describe.each(all)("$name", ({ graph, variant }) => {
  it("visits nodes in the textbook order, and nothing it cannot reach", () => {
    for (const input of inputs) {
      const last = record(variant, input).at(-1)!.state;
      expect(last.order).toEqual(expected[graph.slug](input));
      const reached = new Set(last.order);
      for (const node of last.nodes) expect(node.tone).toBe(reached.has(node.id) ? "visited" : "idle");
    }
  });

  it("ends with one tree edge into every visited node but the start", () => {
    for (const input of inputs) {
      const last = record(variant, input).at(-1)!.state;
      expect(last.edges.filter((edge) => edge.tone === "tree")).toHaveLength(last.order.length - 1);
      expect(last.waiting!.items).toEqual([]);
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

  it("shows code that really searches", () => {
    const shown = runListing<[unknown, number], number[]>(variant.code);
    for (const input of inputs) {
      if (graph.weighted) expect(shown(weightedAdjacency(input), input.start)).toEqual(expectedDistances(input));
      else expect(shown(adjacency(input), input.start)).toEqual(expected[graph.slug](input));
    }
  });
});

it("breadth-first search empties the queue in the order nodes went in", () => {
  const input: GraphInput = { nodeCount: 3, edges: [[0, 1], [0, 2]], start: 0 };
  const steps = record(breadthFirstSearch.variants[0], input);
  expect(steps.map((s) => s.line)).toEqual([
    "makeVisited", "clear", "clearOne", "clear", "clearOne", "clear", "clearOne", "clear", "makeOrder", "makeQueue", "startHead",
    "queueStart", "markStart", "loop", "dequeue", "moveHead", "visit",
    "scan", "neighbour", "check", "mark", "enqueue", "scan", "neighbour", "check", "mark", "enqueue", "scan",
    "loop", "dequeue", "moveHead", "visit", "scan", "neighbour", "check", "scan",
    "loop", "dequeue", "moveHead", "visit", "scan", "neighbour", "check", "scan",
    "loop", "done",
  ]);
  const afterQueuing = steps.findLast((s) => s.line === "enqueue")!.state;
  expect(afterQueuing.waiting!.items).toEqual([1, 2]);
});

it("depth-first search, recursive, keeps unfinished calls on the call stack", () => {
  const input: GraphInput = { nodeCount: 3, edges: [[0, 1], [1, 2]], start: 0 };
  const steps = record(depthFirstSearch.variants[1], input);
  const deepest = steps.find((s) => s.line === "visit" && s.state.order.length === 3)!.state;
  expect(deepest.waiting!.items).toEqual([0, 1, 2]);
  expect(deepest.nodes.map((node) => node.tone)).toEqual(["waiting", "waiting", "current"]);
});

describe("parseEdges", () => {
  it("reads edges, drops repeats and counts the nodes", () => {
    expect(parseEdges("0-1, 1-2 2-1,", 10)).toEqual({ ok: true, nodeCount: 3, edges: [[0, 1], [1, 2]], weights: [] });
    expect(parseEdges("0-1:4 1-2:9", 10, { weighted: true })).toEqual({ ok: true, nodeCount: 3, edges: [[0, 1], [1, 2]], weights: [4, 9] });
  });

  it("explains what is wrong", () => {
    expect(parseEdges("", 10)).toMatchObject({ ok: false, error: expect.stringContaining("at least one edge") });
    expect(parseEdges("0-1, 2", 10)).toMatchObject({ ok: false, error: expect.stringContaining("dash") });
    expect(parseEdges("0-10", 10)).toMatchObject({ ok: false, error: expect.stringContaining("0 to 9") });
    expect(parseEdges("3-3", 10)).toMatchObject({ ok: false, error: expect.stringContaining("itself") });
    expect(parseEdges("0-1", 10, { weighted: true })).toMatchObject({ ok: false, error: expect.stringContaining("needs a weight") });
    expect(parseEdges("0-1:4", 10)).toMatchObject({ ok: false, error: expect.stringContaining("ignores weights") });
    expect(parseEdges("0-1:0", 10, { weighted: true })).toMatchObject({ ok: false, error: expect.stringContaining("1 to 9") });
  });

  it("reads the start node", () => {
    expect(parseStart(" 2 ", 3)).toEqual({ ok: true, value: 2 });
    expect(parseStart("3", 3)).toMatchObject({ ok: false });
    expect(parseStart("a", 3)).toMatchObject({ ok: false });
  });
});

it("Dijkstra shows every final distance under its node", () => {
  for (const input of inputs) {
    const last = record(dijkstra.variants[0], input).at(-1)!.state;
    const distances = expectedDistances(input);
    expect(last.nodes.map((node) => node.note)).toEqual(distances.map((d) => (d === Infinity ? "∞" : String(d))));
  }
});

it("Dijkstra finds the longer-looking route when it is shorter", () => {
  // 5 is 1 + 5 = 6 away through 2, and 4 + 2 + 1 = 7 away through 1 and 4.
  const input: GraphInput = {
    nodeCount: 8,
    edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [3, 7], [4, 5], [4, 7]],
    weights: [4, 1, 1, 2, 5, 8, 3, 1, 6],
    start: 0,
  };
  const last = record(dijkstra.variants[0], input).at(-1)!.state;
  expect(last.nodes.map((node) => node.note)).toEqual(["0", "4", "1", "5", "6", "6", "9", "8"]);
  expect(last.order).toEqual([0, 2, 1, 3, 4, 5, 7, 6]);
  const viaTwo = last.edges.find((edge) => edge.from === 2 && edge.to === 5)!;
  expect(viaTwo.tone).toBe("tree");
});
