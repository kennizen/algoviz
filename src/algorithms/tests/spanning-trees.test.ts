import { describe, expect, it } from "vitest";
import { record } from "@/engine/record";
import { edgeKey, edgeList, weightedAdjacency, type GraphFrame, type GraphInput, type WeightedEdge } from "../graph-frame";
import { kruskal } from "../kruskal";
import { prim } from "../prim";
import { expectBareBones, expectFitsPanel, randomGraphs, runListing, seededRandom } from "./test-helpers";

const random = seededRandom(20261228);

/** Graphs of 2 to 10 nodes, some in more than one piece. */
const inputs: GraphInput[] = [
  { nodeCount: 8, edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [3, 7], [4, 5], [4, 7]], weights: [4, 1, 1, 2, 5, 8, 3, 1, 6], start: 0 },
  { nodeCount: 4, edges: [[0, 1], [2, 3]], weights: [3, 5], start: 2 },
  ...randomGraphs(random, 40),
];

/** The nodes the start can reach. */
function reach({ nodeCount, edges }: GraphInput, start: number) {
  const seen = new Set([start]);
  for (let round = 0; round < nodeCount; round++) {
    for (const [a, b] of edges) {
      if (seen.has(a)) seen.add(b);
      if (seen.has(b)) seen.add(a);
    }
  }
  return seen;
}

/**
 * The lightest total weight that joins the nodes in `keep`, by trying every set of edges that could do it.
 * Slow, but a different method from both listings. Pieces with many edges are left to the other checks.
 */
function lightestTotal(input: GraphInput, keep: Set<number>): number | null {
  const edges = edgeList(input).filter((edge) => keep.has(edge.from));
  if (edges.length > 14) return null;
  let best = Infinity;
  for (let mask = 0; mask < 1 << edges.length; mask++) {
    const chosen = edges.filter((_, n) => mask & (1 << n));
    if (chosen.length !== keep.size - 1) continue;
    const joined = reach({ ...input, edges: chosen.map((edge) => [edge.from, edge.to]) }, [...keep][0]);
    if ([...keep].every((node) => joined.has(node))) best = Math.min(best, chosen.reduce((sum, edge) => sum + edge.weight, 0));
  }
  return best === Infinity ? 0 : best;
}

/** True when the edges join every node in `keep` and make no loop. */
function isSpanningTree(edges: [number, number][], keep: Set<number>) {
  if (edges.length !== keep.size - 1) return false;
  const joined = reach({ nodeCount: 10, edges, start: 0 }, [...keep][0]);
  return [...keep].every((node) => joined.has(node));
}

/** The edges the last step shows as the tree. */
const treeEdges = (last: GraphFrame) => last.edges.filter((edge) => edge.tone === "tree").map((edge) => [edge.from, edge.to] as [number, number]);

describe.each(kruskal.variants)("Kruskal, $id", (variant) => {
  it("ends with the lightest edges that join each piece of the graph", () => {
    for (const input of inputs) {
      const last = record(variant, input).at(-1)!.state;
      const kept = treeEdges(last);
      // A forest: one tree for each piece.
      const pieces = new Set<string>();
      for (let node = 0; node < input.nodeCount; node++) pieces.add([...reach(input, node)].sort().join());
      expect(kept).toHaveLength(input.nodeCount - pieces.size);
      let total = 0;
      for (const piece of pieces) {
        const nodes = new Set(piece.split(",").map(Number));
        const light = lightestTotal(input, nodes);
        const inPiece = kept.filter(([a]) => nodes.has(a));
        expect(isSpanningTree(inPiece, nodes) || nodes.size === 1).toBe(true);
        if (light !== null) {
          const weights = new Map(edgeList(input).map((edge) => [edgeKey(edge.from, edge.to), edge.weight]));
          expect(inPiece.reduce((sum, [a, b]) => sum + weights.get(edgeKey(a, b))!, 0)).toBe(light);
        }
        total += inPiece.length;
      }
      expect(total).toBe(kept.length);
    }
  });

  it("leaves out every edge that would close a loop", () => {
    for (const input of inputs) {
      const last = record(variant, input).at(-1)!.state;
      const skipped = last.edges.filter((edge) => edge.tone === "skipped").length;
      expect(skipped + treeEdges(last).length).toBe(input.edges.length);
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

  it("shows code that really finds the tree", () => {
    const shown = runListing<[number, WeightedEdge[]], WeightedEdge[]>(variant.code);
    for (const input of inputs) {
      const sorted = [...edgeList(input)].sort((a, b) => a.weight - b.weight);
      const last = record(variant, input).at(-1)!.state;
      expect(shown(input.nodeCount, sorted).map((edge) => edgeKey(edge.from, edge.to)).sort()).toEqual(
        treeEdges(last).map(([a, b]) => edgeKey(a, b)).sort(),
      );
    }
  });
});

describe.each(prim.variants)("Prim, $id", (variant) => {
  it("ends with the lightest tree that joins every node the start can reach", () => {
    for (const input of inputs) {
      const last = record(variant, input).at(-1)!.state;
      const nodes = reach(input, input.start);
      const kept = treeEdges(last);
      expect(isSpanningTree(kept, nodes) || nodes.size === 1).toBe(true);
      const light = lightestTotal(input, nodes);
      if (light !== null) expect(last.count!.value).toBe(light);
      expect(new Set(last.order)).toEqual(nodes);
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

  it("shows code that really finds the tree", () => {
    const shown = runListing<[unknown, number], number[]>(variant.code);
    for (const input of inputs) {
      const parent = shown(weightedAdjacency(input), input.start);
      const last = record(variant, input).at(-1)!.state;
      const fromParents = parent.flatMap((p, node) => (p >= 0 ? [edgeKey(p, node)] : [])).sort();
      expect(fromParents).toEqual(treeEdges(last).map(([a, b]) => edgeKey(a, b)).sort());
    }
  });
});

it("Kruskal and Prim find trees of the same weight on a graph in one piece", () => {
  const input = inputs[0];
  const kruskalTotal = record(kruskal.variants[0], input).at(-1)!.state.count!.value;
  const primTotal = record(prim.variants[0], input).at(-1)!.state.count!.value;
  expect(kruskalTotal).toBe(20);
  expect(primTotal).toBe(20);
});

it("Kruskal shows which node each node hangs from", () => {
  const steps = record(kruskal.variants[0], inputs[0]);
  const joined = steps.find((s) => s.line === "join")!.state;
  // The lightest edge, 0–2, hangs 0 from 2.
  expect(joined.nodes[0].note).toBe("↑2");
});
