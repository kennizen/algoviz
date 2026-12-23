# Algo Visualizer

**Watch algorithms think, one line at a time.**

Algo Visualizer runs real code and shows you every step: the line that just ran, a plain sentence saying what it did, and an animation of the data it changed. Step forwards and backwards, scrub to any moment, or try your own input.

![Merge sort, partway through merging two halves](docs/merge-sort.png)

## Features

- **The code you see is the code that runs.** Each page traces its listing like a debugger, so the highlighted line can never drift from the animation.
- **One plain sentence per step.** "12 is bigger than 9, so it moves right." No jargon, no guessing what just happened.
- **Iterative and recursive, side by side.** Where both make sense, switch between them and watch the call stack grow and unwind.
- **Code that carries to any language.** Listings use only loops, ifs, indexing and `.length`. No `push`, `map` or other built-ins hide the real work.
- **Your input, your pace.** Type your own numbers, graph or tree, or press Random. Play at 0.5x to 16x, step one line at a time, or drag the slider.
- **Calm motion.** Soft springs with very little bounce, and each move finishes before the next one starts.

![Dijkstra's shortest path, with distances under each node](docs/dijkstra.png)

## What's inside

| Group | Algorithms |
| --- | --- |
| **Sorting** | Bubble sort, selection sort, insertion sort, shell sort, merge sort, quicksort, heap sort, counting sort, radix sort, bucket sort |
| **Searching** | Linear search, binary search |
| **Trees** | Binary search tree insert, depth-first traversal (preorder, inorder, postorder), level-order traversal |
| **Graphs** | Breadth-first search, depth-first search, topological sort, Dijkstra, Bellman-Ford, Floyd-Warshall, Kruskal's minimum spanning tree, Prim's minimum spanning tree |

Every page also shows the best and worst time, the extra space, and one more fact worth knowing, such as whether a sort is stable.

## Run it

You need Node 20.19 or newer.

From the project folder:

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the dev server on port 3000 |
| `npm test` | Runs the tests once |
| `npm run test:watch` | Runs the tests on every change |
| `npm run lint` | Lints with oxlint |
| `npm run build` | Type checks and builds into `dist` |
| `npm run preview` | Serves the build locally |

## How it works

```
listing  →  traceListing()  →  stops  →  traced() explains and draws  →  Step[]  →  player  →  React
```

1. **Trace.** `traceListing()` adds a pause before every line that does work, including each check of a loop condition. Then it runs the listing. Each pause records the line and the variables being watched.
2. **Explain and draw.** `traced()` turns each pause into a step: the line's id, a sentence from the algorithm's `explain`, and a picture of the data from its `draw`.
3. **Record.** `record()` collects every step before anything is drawn. Playing, stepping back and scrubbing are then all the same thing: moving an index.
4. **Animate.** Every value keeps an id for the whole run, so the stage can follow it as it moves. The animation comes from the data. No algorithm contains animation code.

| Folder | What it holds |
| --- | --- |
| `src/engine` | The tracer, recorder, player, step types and input parsing. No React and no knowledge of any algorithm. Its tests are in `src/engine/tests`. |
| `src/algorithms` | One file per algorithm, the frames each kind of page draws with, and the sidebar catalog. Its tests are in `src/algorithms/tests`. |
| `src/components` | The page (`Visualizer`), the stages that draw bars, graphs and trees, the controls and the input forms. |

## Add an algorithm

1. **Write the listing.** Create `src/algorithms/<name>.ts` and write the code as a list of lines. Give every line that runs an `id`.
2. **Explain it.** Write `explain`, which gives one sentence for each line id, and `draw`, which turns the listing's variables into a frame. Pass both to `traced()` to get the `run` function.
3. **Register it.** Export it and add it to the list for its kind of page (`sort-list.ts`, `search-list.ts`, `tree-list.ts` or `graph-list.ts`), then give it a sidebar entry with the same `slug` in `catalog.ts`. Each kind of page loads on its own the first time it opens, so the sidebar never pulls in algorithm code.

The page, controls and code panel all work from that.

### Rules for listings

- Keep them simple enough to follow at a glance, with descriptive names and no bitwise tricks.
- Keep them bare bones: loops, ifs, indexing and `.length` only. `Math.floor` is fine for integer division.
- Keep every line at most 56 characters, so it fits the code panel without scrolling sideways.
- Put the iterative version first. If a sensible recursive version exists, add it too.

The tests check all of this. They also run every listing as plain JavaScript, compare it against a separately written answer, and check that every step points at a real line.

### Graph algorithms

- **Input shape.** Pick the shape that suits the listing: `adjacency()` for neighbour lists, `weightedAdjacency()` with weights, `outgoing()` for one-way edges, or `edgeList()` for a plain list of edges.
- **Input options.** Set what the input needs on the `GraphAlgorithm`: `weighted`, `directed`, `negativeWeights`, `acyclic`, `usesStart` and `maxNodes`. The input form and its Random button follow them.
- **Layout.** Nodes sit in fixed places from `LAYOUT`, so a graph always looks the same. Random graphs only use the short edges in `NEARBY`.
- **Nested data.** The tracer copies lists one level deep. If a listing changes nested lists or objects, as Floyd-Warshall's table does, follow those changes in the context, line by line.

## Built with

React 19, TypeScript, Vite, Tailwind CSS 4, Motion, Zustand and React Router. Tests use Vitest, and linting uses oxlint.
