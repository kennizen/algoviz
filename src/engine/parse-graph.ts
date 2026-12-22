/** Graph input, read from text. Kept apart from the algorithms so the engine knows nothing about them. */

export type EdgesResult =
  | { ok: true; nodeCount: number; edges: [number, number][]; weights: number[] }
  | { ok: false; error: string };

/** The biggest weight an edge can have, so labels stay one digit. Negative weights go down to -MAX_WEIGHT. */
export const MAX_WEIGHT = 9;
export type StartResult = { ok: true; value: number } | { ok: false; error: string };

export interface EdgeOptions {
  /** Every edge needs a weight after a colon: "0-1:4". */
  weighted?: boolean;
  /** Edges go one way, from the first node to the second, and are written with an arrow: "0>1". */
  directed?: boolean;
  /** Weights may be negative or 0, as Bellman-Ford allows. Otherwise they run from 1. */
  negative?: boolean;
}

/**
 * Reads "0-1, 0-2 1-3" into edges between nodes 0 to maxNodes - 1, with errors a person can act on.
 * A weighted graph needs a weight on every edge, written after a colon: "0-1:4".
 * A directed graph writes each edge with an arrow, "0>1", and "0->1" works too.
 */
export function parseEdges(text: string, maxNodes: number, { weighted = false, directed = false, negative = false }: EdgeOptions = {}): EdgesResult {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  const join = directed ? ">" : "-";
  const example = (a: number, b: number, w?: number) => `${a}${join}${b}${weighted ? `:${w ?? 4}` : ""}`;
  if (parts.length === 0) return { ok: false, error: `Enter at least one edge, like ${example(0, 1)}.` };
  const edges: [number, number][] = [];
  const weights: number[] = [];
  const seen = new Set<string>();
  let nodeCount = 0;
  const lowest = negative ? -MAX_WEIGHT : 1;
  for (const part of parts) {
    const match = directed ? /^(\d+)-?>(\d+)(?::(-?\d+))?$/.exec(part) : /^(\d+)-(\d+)(?::(-?\d+))?$/.exec(part);
    if (!match) {
      if (directed && /^\d+-\d+/.test(part)) {
        return { ok: false, error: `"${part}" needs a direction. Edges here go one way: write ${part.replace("-", ">")} for an edge from ${part.split("-")[0]} to ${part.split("-")[1].split(":")[0]}.` };
      }
      const shape = directed ? "two nodes joined by an arrow" : "two nodes joined by a dash";
      const like = weighted ? `${shape}, then a colon and its weight, like ${example(0, 1)}` : `${shape}, like ${example(0, 1)}`;
      return { ok: false, error: `"${part}" won't work. Write each edge as ${like}.` };
    }
    const [a, b] = [Number(match[1]), Number(match[2])];
    const weight = match[3] === undefined ? undefined : Number(match[3]);
    if (weighted && weight === undefined) return { ok: false, error: `"${part}" needs a weight. Add a colon and a number, like ${example(a, b)}.` };
    if (!weighted && weight !== undefined) return { ok: false, error: `"${part}" has a weight, but this algorithm ignores weights. Write it as ${example(a, b)}.` };
    if (weight !== undefined && (weight < lowest || weight > MAX_WEIGHT)) {
      return { ok: false, error: `"${part}" won't work. Weights are whole numbers from ${lowest} to ${MAX_WEIGHT}.` };
    }
    if (a >= maxNodes || b >= maxNodes) {
      return { ok: false, error: `"${part}" won't work. Nodes are numbered 0 to ${maxNodes - 1}.` };
    }
    if (a === b) return { ok: false, error: `"${part}" joins a node to itself. Join two different nodes.` };
    const key = directed ? `${a}>${b}` : a < b ? `${a}-${b}` : `${b}-${a}`;
    // The same edge twice is still one edge.
    if (seen.has(key)) continue;
    // Two edges between the same nodes, one each way, would be drawn on top of each other.
    if (directed && seen.has(`${b}>${a}`)) {
      return { ok: false, error: `${b}>${a} and ${a}>${b} would be drawn on top of each other. Keep one of them.` };
    }
    seen.add(key);
    edges.push([a, b]);
    if (weight !== undefined) weights.push(weight);
    nodeCount = Math.max(nodeCount, a + 1, b + 1);
  }
  return { ok: true, nodeCount, edges, weights };
}

/** A loop of directed edges, as its nodes from start back to start, or null when there is none. */
export function findCycle(nodeCount: number, edges: [number, number][]): number[] | null {
  const next: number[][] = Array.from({ length: nodeCount }, () => []);
  for (const [a, b] of edges) next[a].push(b);
  // 0: not seen, 1: on the current path, 2: finished.
  const state = new Array<number>(nodeCount).fill(0);
  const path: number[] = [];
  const explore = (node: number): number[] | null => {
    state[node] = 1;
    path.push(node);
    for (const to of next[node]) {
      if (state[to] === 1) return [...path.slice(path.indexOf(to)), to];
      if (state[to] === 0) {
        const found = explore(to);
        if (found) return found;
      }
    }
    path.pop();
    state[node] = 2;
    return null;
  };
  for (let node = 0; node < nodeCount; node++) {
    if (state[node] === 0) {
      const found = explore(node);
      if (found) return found;
    }
  }
  return null;
}

/** Reads the node a search starts from. */
export function parseStart(text: string, nodeCount: number): StartResult {
  const part = text.trim();
  if (!/^\d+$/.test(part) || Number(part) >= nodeCount) {
    return { ok: false, error: `Start at a node from 0 to ${nodeCount - 1}.` };
  }
  return { ok: true, value: Number(part) };
}
