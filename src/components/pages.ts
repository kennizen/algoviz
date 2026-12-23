import { lazy } from "react";
import type { PageKind } from "@/algorithms/catalog";

// Each kind of page, with its algorithms, is its own file that loads the first time it is needed.
const loaders = {
  sort: () => import("./sort-visualizer"),
  search: () => import("./search-visualizer"),
  tree: () => import("./tree-visualizer"),
  graph: () => import("./graph-visualizer"),
} satisfies Record<PageKind, () => Promise<{ default: React.ComponentType<{ slug: string }> }>>;

export const Pages: Record<PageKind, React.ComponentType<{ slug: string }>> = {
  sort: lazy(loaders.sort),
  search: lazy(loaders.search),
  tree: lazy(loaders.tree),
  graph: lazy(loaders.graph),
};

/** Starts loading a kind of page early, such as when a link to it is hovered. Loading twice costs nothing. */
export function preload(kind: PageKind) {
  void loaders[kind]();
}
