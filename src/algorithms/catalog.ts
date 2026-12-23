import type { GraphAlgorithm } from "./graph-frame";
import type { SearchAlgorithm, SortAlgorithm } from "./sort-frame";
import type { StructureAlgorithm } from "./structure";
import type { TreeAlgorithm } from "./tree";

/** Which page draws an algorithm, with the kind of algorithm it draws. */
export interface AlgorithmOf {
  sort: SortAlgorithm;
  search: SearchAlgorithm;
  tree: TreeAlgorithm;
  graph: GraphAlgorithm;
  structure: StructureAlgorithm;
}

export type PageKind = keyof AlgorithmOf;

/**
 * One sidebar link. Without a slug the sidebar shows it as upcoming.
 * `load` fetches the algorithm's own file, so each page is its own download, fetched when it first opens.
 */
export type CatalogItem<Kind extends PageKind = PageKind> =
  | { name: string; slug?: undefined; load?: undefined }
  | { name: string; slug: string; load: () => Promise<AlgorithmOf[Kind]> };

interface Group<Kind extends PageKind> {
  title: string;
  kind: Kind;
  items: CatalogItem<Kind>[];
}

/** A group of links that share a kind of page. */
export type CatalogGroup = { [Kind in PageKind]: Group<Kind> }[PageKind];

/**
 * Everything in the sidebar, in the order to learn it.
 * Each algorithm is only a dynamic import here, so the sidebar loads without any algorithm code.
 */
export const catalog: { title: string; groups: CatalogGroup[] }[] = [
  {
    title: "Algorithms",
    groups: [
      {
        title: "Sorting",
        kind: "sort",
        items: [
          { name: "Bubble sort", slug: "bubble-sort", load: async () => (await import("./bubble-sort")).bubbleSort },
          { name: "Selection sort", slug: "selection-sort", load: async () => (await import("./selection-sort")).selectionSort },
          { name: "Insertion sort", slug: "insertion-sort", load: async () => (await import("./insertion-sort")).insertionSort },
          { name: "Shell sort", slug: "shell-sort", load: async () => (await import("./shell-sort")).shellSort },
          { name: "Merge sort", slug: "merge-sort", load: async () => (await import("./merge-sort")).mergeSort },
          { name: "Quicksort", slug: "quicksort", load: async () => (await import("./quick-sort")).quickSort },
          { name: "Heap sort", slug: "heap-sort", load: async () => (await import("./heap-sort")).heapSort },
          { name: "Counting sort", slug: "counting-sort", load: async () => (await import("./counting-sort")).countingSort },
          { name: "Radix sort", slug: "radix-sort", load: async () => (await import("./radix-sort")).radixSort },
          { name: "Bucket sort", slug: "bucket-sort", load: async () => (await import("./bucket-sort")).bucketSort },
        ],
      },
      {
        title: "Searching",
        kind: "search",
        items: [
          { name: "Linear search", slug: "linear-search", load: async () => (await import("./linear-search")).linearSearch },
          { name: "Binary search", slug: "binary-search", load: async () => (await import("./binary-search")).binarySearch },
        ],
      },
      {
        title: "Trees",
        kind: "tree",
        items: [
          { name: "Depth-first traversal", slug: "depth-first-traversal", load: async () => (await import("./tree-traversal")).depthFirstTraversal },
          { name: "Level-order traversal", slug: "level-order-traversal", load: async () => (await import("./level-order")).levelOrderTraversal },
        ],
      },
      {
        title: "Graphs",
        kind: "graph",
        items: [
          { name: "Breadth-first search", slug: "breadth-first-search", load: async () => (await import("./breadth-first-search")).breadthFirstSearch },
          { name: "Depth-first search", slug: "depth-first-search", load: async () => (await import("./depth-first-search")).depthFirstSearch },
          { name: "Topological sort", slug: "topological-sort", load: async () => (await import("./topological-sort")).topologicalSort },
          { name: "Dijkstra's shortest path", slug: "dijkstra", load: async () => (await import("./dijkstra")).dijkstra },
          { name: "Bellman-Ford", slug: "bellman-ford", load: async () => (await import("./bellman-ford")).bellmanFord },
          { name: "Floyd-Warshall", slug: "floyd-warshall", load: async () => (await import("./floyd-warshall")).floydWarshall },
          { name: "Kruskal's spanning tree", slug: "kruskal", load: async () => (await import("./kruskal")).kruskal },
          { name: "Prim's spanning tree", slug: "prim", load: async () => (await import("./prim")).prim },
        ],
      },
    ],
  },
  {
    title: "Data structures",
    groups: [
      {
        title: "Linear",
        kind: "structure",
        items: [
          { name: "Linked list", slug: "linked-list", load: async () => (await import("./linked-list")).linkedList },
          { name: "Stack", slug: "stack", load: async () => (await import("./stack")).stack },
          { name: "Queue", slug: "queue", load: async () => (await import("./queue")).queue },
        ],
      },
      {
        title: "Trees",
        kind: "structure",
        items: [
          { name: "Binary search tree", slug: "binary-search-tree", load: async () => (await import("./binary-search-tree")).binarySearchTree },
          { name: "B-tree", slug: "b-tree", load: async () => (await import("./b-trees")).bTree },
          { name: "B+ tree", slug: "b-plus-tree", load: async () => (await import("./b-trees")).bPlusTree },
        ],
      },
      {
        title: "Hashing",
        kind: "structure",
        items: [
          { name: "Hash table", slug: "hash-table", load: async () => (await import("./hash-table")).hashTable },
        ],
      },
    ],
  },
];

/** A page in the app: its slug, the kind of page that draws it, and how to fetch its algorithm. */
export type PageEntry = { [Kind in PageKind]: { slug: string; kind: Kind; load: () => Promise<AlgorithmOf[Kind]> } }[PageKind];

/** Every sidebar link that has a page. */
export const pages: PageEntry[] = catalog.flatMap((section) =>
  section.groups.flatMap((group): PageEntry[] =>
    (group.items as CatalogItem[]).flatMap((item) => (item.slug ? [{ slug: item.slug, kind: group.kind, load: item.load } as PageEntry] : [])),
  ),
);
