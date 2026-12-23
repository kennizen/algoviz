export interface CatalogItem {
  name: string;
  /** Present once the page exists. Without it the sidebar shows the item as upcoming. */
  slug?: string;
}

/** Which page draws an algorithm. Each kind is loaded on its own, when first opened. */
export type PageKind = "sort" | "search" | "tree" | "graph";

export interface CatalogGroup {
  title: string;
  kind: PageKind;
  items: CatalogItem[];
}

/**
 * Everything in the sidebar, in the order to learn it.
 * It holds names only, so the sidebar loads without any algorithm code.
 */
export const catalog: { title: string; groups: CatalogGroup[] }[] = [
  {
    title: "Algorithms",
    groups: [
      {
        title: "Sorting",
        kind: "sort",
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
        kind: "search",
        items: [
          { name: "Linear search", slug: "linear-search" },
          { name: "Binary search", slug: "binary-search" },
        ],
      },
      {
        title: "Trees",
        kind: "tree",
        items: [
          { name: "Binary search tree", slug: "binary-search-tree" },
          { name: "Depth-first traversal", slug: "depth-first-traversal" },
          { name: "Level-order traversal", slug: "level-order-traversal" },
        ],
      },
      {
        title: "Graphs",
        kind: "graph",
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

/** Every sidebar link that has a page, with the kind of page that draws it. */
export const pages: { slug: string; kind: PageKind }[] = catalog.flatMap((section) =>
  section.groups.flatMap((group) => group.items.flatMap((item) => (item.slug ? [{ slug: item.slug, kind: group.kind }] : []))),
);
