# Working on this project

Plain React with Vite. No Next.js.

The app teaches concepts. The page shows the animation, one plain sentence per step, the number input and the code. On wide screens the code sits beside the animation. On smaller screens it is behind a "Show code" button.

Each algorithm keeps its code listings, and the page shows them with the line that ran highlighted:

- Keep them simple enough to follow at a glance. Use descriptive names and no bitwise tricks.
- Keep them bare bones, so the logic carries to any language: loops, ifs, indexing and `.length` only. No built-in helpers such as `slice`, `push`, `map` or spread, and no default parameters. `Math.floor` is fine for integer division. The tests in `src/algorithms/tests` check this.
- Keep every line at most 56 characters, comments included, so it fits the code panel without scrolling sideways. The tests in `src/algorithms/tests` check this.
- Put the iterative version first. If a sensible recursive version exists, show both.
- The listing must really run. The page traces the listing itself, one step for every line that runs, like a debugger. So every line that runs needs an `id` and a sentence in `explain`. The tests in `src/algorithms/tests` check this.

Motion should feel calm: soft springs, very little bounce, and each move finishes before the next step.
