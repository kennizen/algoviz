import { bellmanFord } from "./bellman-ford";
import { binarySearch } from "./binary-search";
import { binarySearchTree } from "./binary-search-tree";
import { breadthFirstSearch } from "./breadth-first-search";
import { bubbleSort } from "./bubble-sort";
import { bucketSort } from "./bucket-sort";
import { countingSort } from "./counting-sort";
import { depthFirstSearch } from "./depth-first-search";
import { dijkstra } from "./dijkstra";
import { floydWarshall } from "./floyd-warshall";
import type { GraphAlgorithm } from "./graph-frame";
import { heapSort } from "./heap-sort";
import { insertionSort } from "./insertion-sort";
import { kruskal } from "./kruskal";
import { levelOrderTraversal } from "./level-order";
import { linearSearch } from "./linear-search";
import { mergeSort } from "./merge-sort";
import { prim } from "./prim";
import { quickSort } from "./quick-sort";
import { radixSort } from "./radix-sort";
import { selectionSort } from "./selection-sort";
import { shellSort } from "./shell-sort";
import { topologicalSort } from "./topological-sort";
import type { TreeAlgorithm } from "./tree";
import { depthFirstTraversal } from "./tree-traversal";
import type { SearchAlgorithm, SortAlgorithm } from "./sort-frame";

export const sorts: SortAlgorithm[] = [bubbleSort, selectionSort, insertionSort, shellSort, mergeSort, quickSort, heapSort, countingSort, radixSort, bucketSort];

export const searches: SearchAlgorithm[] = [linearSearch, binarySearch];

export const trees: TreeAlgorithm[] = [binarySearchTree, depthFirstTraversal, levelOrderTraversal];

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

/** True when the slug has a page. */
export function hasPage(slug: string) {
  return [...sorts, ...searches, ...trees, ...graphs].some((algorithm) => algorithm.slug === slug);
}

export interface CatalogItem {
  name: string;
  /** Present once the page exists. Without it the sidebar shows the item as upcoming. */
  slug?: string;
}

/** Everything in the sidebar, in the order to learn it. */
export const catalog: { title: string; groups: { title: string; items: CatalogItem[] }[] }[] = [
  {
    title: "Algorithms",
    groups: [
      {
        title: "Sorting",
        items: [
          { name: "Bubble sort", slug: "bubble-sort" },
          { name: "Selection sort", slug: "selection-sort" },
          { name: "Insertion sort", slug: "insertion-sort" },
          { name: "Shell sort", slug: "shell-sort" },
          { name: "Merge sort", slug: "merge-sort" },
          { name: "Quicksort", slug: "quicksort" },
          { name: "Heap sort", slug: "heap-sort" },
          { name: "Counting sort", slug: "counting-sort" },
          { name: "Radix sort", slug: "radix-sort" },
          { name: "Bucket sort", slug: "bucket-sort" },
        ],
      },
      {
        title: "Searching",
        items: [
          { name: "Linear search", slug: "linear-search" },
          { name: "Binary search", slug: "binary-search" },
        ],
      },
      {
        title: "Trees",
        items: [
          { name: "Binary search tree", slug: "binary-search-tree" },
          { name: "Depth-first traversal", slug: "depth-first-traversal" },
          { name: "Level-order traversal", slug: "level-order-traversal" },
        ],
      },
      {
        title: "Graphs",
        items: [
          { name: "Breadth-first search", slug: "breadth-first-search" },
          { name: "Depth-first search", slug: "depth-first-search" },
          { name: "Topological sort", slug: "topological-sort" },
          { name: "Dijkstra's shortest path", slug: "dijkstra" },
          { name: "Bellman-Ford", slug: "bellman-ford" },
          { name: "Floyd-Warshall", slug: "floyd-warshall" },
          { name: "Kruskal's spanning tree", slug: "kruskal" },
          { name: "Prim's spanning tree", slug: "prim" },
        ],
      },
    ],
  },
];
