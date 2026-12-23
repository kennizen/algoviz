import { bellmanFord } from "./bellman-ford";
import { breadthFirstSearch } from "./breadth-first-search";
import { depthFirstSearch } from "./depth-first-search";
import { dijkstra } from "./dijkstra";
import { floydWarshall } from "./floyd-warshall";
import type { GraphAlgorithm } from "./graph-frame";
import { kruskal } from "./kruskal";
import { prim } from "./prim";
import { topologicalSort } from "./topological-sort";

/** The graph pages, in sidebar order. Only the graph page loads this file. */
export const graphs: GraphAlgorithm[] = [
  breadthFirstSearch,
  depthFirstSearch,
  topologicalSort,
  dijkstra,
  bellmanFord,
  floydWarshall,
  kruskal,
  prim,
];
