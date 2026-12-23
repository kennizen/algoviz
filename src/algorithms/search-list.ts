import { binarySearch } from "./binary-search";
import { linearSearch } from "./linear-search";
import type { SearchAlgorithm } from "./sort-frame";

/** The search pages, in sidebar order. Only the search page loads this file. */
export const searches: SearchAlgorithm[] = [linearSearch, binarySearch];
