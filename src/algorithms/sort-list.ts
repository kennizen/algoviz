import { bubbleSort } from "./bubble-sort";
import { bucketSort } from "./bucket-sort";
import { countingSort } from "./counting-sort";
import { heapSort } from "./heap-sort";
import { insertionSort } from "./insertion-sort";
import { mergeSort } from "./merge-sort";
import { quickSort } from "./quick-sort";
import { radixSort } from "./radix-sort";
import { selectionSort } from "./selection-sort";
import { shellSort } from "./shell-sort";
import type { SortAlgorithm } from "./sort-frame";

/** The sort pages, in sidebar order. Only the sort page loads this file. */
export const sorts: SortAlgorithm[] = [
  bubbleSort,
  selectionSort,
  insertionSort,
  shellSort,
  mergeSort,
  quickSort,
  heapSort,
  countingSort,
  radixSort,
  bucketSort,
];
