import { binarySearchTree } from "./binary-search-tree";
import { levelOrderTraversal } from "./level-order";
import type { TreeAlgorithm } from "./tree";
import { depthFirstTraversal } from "./tree-traversal";

/** The tree pages, in sidebar order. Only the tree page loads this file. */
export const trees: TreeAlgorithm[] = [binarySearchTree, depthFirstTraversal, levelOrderTraversal];
