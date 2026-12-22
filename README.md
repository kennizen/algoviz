# Algo Visualizer

Watch algorithms run step by step, forwards and backwards, with a plain sentence explaining each move. Ready so far:

- **Sorting:** bubble, selection, insertion, shell, merge, quick, heap, counting, radix and bucket sort.
- **Searching:** linear and binary search.
- **Trees:** binary search tree insert, depth-first traversal (preorder, inorder, postorder) and level-order traversal.
- **Graphs:** breadth-first and depth-first search, topological sort, Dijkstra, Bellman-Ford and Floyd-Warshall shortest paths, and Kruskal's and Prim's minimum spanning trees.

Built with React, TypeScript, Vite, Tailwind, Motion and Zustand.

## Run it

Needs Node 20.19 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm test
npm run lint
npm run build
```

## How it works

The code shown on the page is the code that runs. `traceListing()` adds a pause before every line that does work, including each check of a loop condition, then runs the listing like a debugger stepping through it. Each pause records the line and the watched variables. Every line that runs becomes one step: the line, a sentence saying what it did, and a picture of the data after it ran.

```
listing  ->  traceListing()  ->  stops  ->  traced() explains and draws  ->  Step[]  ->  player (an index)  ->  React
```

`record()` collects every step before anything is drawn. Playing, stepping back and scrubbing are then all the same operation: changing an index. The cost is memory, one snapshot per step, which is small at the 16-item limit.

Every value keeps an id for the whole run. The stage uses it to follow a bar as it moves, so the animation comes from the data and no algorithm contains animation code.

| Folder | What it holds |
| --- | --- |
| `src/engine` | Step types, the tracer, recorder, player and input parsing. No React, no algorithm knowledge. |
| `src/algorithms` | One file per algorithm, the frame that sorts and searches draw with, and the sidebar catalog. |
| `src/components` | Sidebar, stages and controls. `Visualizer` is the page; `SortVisualizer`, `SearchVisualizer`, `TreeVisualizer` and `GraphVisualizer` add their own stage, facts and input form. |

## Add a sorting algorithm

1. Create `src/algorithms/<name>.ts`. Write the code listing and give every line that runs an `id`. Then write `explain`, one sentence per line id, and `draw`, which turns the listing's variables into a `SortFrame`. Pass them to `traced()` to get the `run` function.
2. Export it as a `SortAlgorithm` and add it to `sorts` in `catalog.ts`.
3. Give its sidebar entry a `slug`.

The page shows the listing beside the animation and highlights the line that ran. A switch above it picks the iterative or recursive version, and that switch changes the animation too, because each step points at a line of one listing. `pageVariant` sets which version a page starts on.

The page, animation, controls and tests all work from that. The tests check every step, and also run each listing to prove that it sorts.

## Add a searching algorithm

The same, with three differences:

- Export it as a `SearchAlgorithm` and add it to `searches` in `catalog.ts`. Set `needsSorted`.
- Its input is a list and a target. Give `traced()` an `args` function that passes both, and a `finish` function for the last step's variables.
- `draw` sets the frame's `target`, which the stage draws as a dashed line at that height, so each bar can be read against it.

## Add a graph algorithm

Graphs draw with `GraphFrame` from `graph-frame.ts`, and `GraphStage` draws the nodes, edges, waiting list and visit order. A frame can give its own `strips` instead, mark edges as `directed`, and carry a distance `matrix`, as Floyd-Warshall's does.

- The listing takes the graph in the shape that suits it: `adjacency()` for neighbour lists, `weightedAdjacency()` with weights, `outgoing()` for one-way edges, or `edgeList()` for a plain list of edges.
- Say what the input needs on the `GraphAlgorithm`: `weighted`, `directed`, `negativeWeights`, `acyclic`, `usesStart` and `maxNodes`. The input form and its Random button follow them.
- Nodes sit in fixed places from `LAYOUT`, so a graph always looks the same. Random graphs only use the short edges in `NEARBY`.
- `explain` keeps a `GraphView` up to date, and `draw` hands it to `drawGraph()`, or builds the frame itself with `placeNodes()`.
- The tracer copies lists one level deep. If the listing changes nested lists or objects, as Floyd-Warshall's table does, follow the changes in the context line by line instead of reading them from the variables.
- Export it as a `GraphAlgorithm` and add it to `graphs` in `catalog.ts`.
