import { pages, type AlgorithmOf, type PageKind } from "../catalog";

/** Loads every page's algorithm of one kind, through the catalog, in sidebar order. */
async function loadAll<Kind extends PageKind>(kind: Kind): Promise<AlgorithmOf[Kind][]> {
  const own = pages.filter((entry) => entry.kind === kind);
  return Promise.all(own.map((entry) => entry.load() as Promise<AlgorithmOf[Kind]>));
}

export const sorts = await loadAll("sort");
export const searches = await loadAll("search");
export const trees = await loadAll("tree");
export const graphs = await loadAll("graph");
export const structures = await loadAll("structure");
