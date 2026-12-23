import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import { pages, type AlgorithmOf, type PageEntry, type PageKind } from "@/algorithms/catalog";

type PageModule<Kind extends PageKind> = { default: ComponentType<{ algorithm: AlgorithmOf[Kind] }> };

// The page that draws each kind of algorithm. It is shared, so it downloads once, with the first page of its kind.
const kinds: { [Kind in PageKind]: () => Promise<PageModule<Kind>> } = {
  sort: () => import("./sort-visualizer"),
  search: () => import("./search-visualizer"),
  tree: () => import("./tree-visualizer"),
  graph: () => import("./graph-visualizer"),
  structure: () => import("./structure-visualizer"),
};

/** Fetches a page's kind of page and its own algorithm side by side. Fetching twice costs nothing. */
function fetchPage(entry: PageEntry) {
  return Promise.all([kinds[entry.kind](), entry.load()]);
}

/** One lazy page for every slug, so opening a page downloads only that algorithm's code. */
export const pageFor: Record<string, LazyExoticComponent<ComponentType>> = {};
for (const entry of pages) {
  pageFor[entry.slug] = lazy(async () => {
    const [module, algorithm] = await fetchPage(entry);
    const Page = module.default as ComponentType<{ algorithm: typeof algorithm }>;
    return { default: () => <Page algorithm={algorithm} /> };
  });
}

const bySlug = new Map(pages.map((entry) => [entry.slug, entry]));

/** Starts fetching a page early, such as when a link to it is hovered. */
export function preload(slug: string) {
  const entry = bySlug.get(slug);
  if (entry) void fetchPage(entry);
}
