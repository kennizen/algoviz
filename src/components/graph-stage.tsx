import { AnimatePresence, motion, type Transition } from "motion/react";
import type { DistanceMatrix, EdgeTone, GraphFrame, GraphStrip } from "@/algorithms/graph-frame";
import type { Tone } from "@/algorithms/sort-frame";

const round = (n: number) => Math.round(n * 100) / 100;

/** Sizes in the units of the drawing, which is 100 wide and 82 tall. */
const RADIUS = 5.2;
const RING = 7;
/** An arrowhead's length and half its width. */
const ARROW_LENGTH = 2.8;
const ARROW_HALF = 1.5;

const edgeStyle: Record<EdgeTone, { stroke: string; width: number; dash?: string }> = {
  idle: { stroke: "var(--tone-idle)", width: 0.6 },
  tree: { stroke: "var(--tone-visited)", width: 1.1 },
  checking: { stroke: "var(--tone-compare)", width: 1.4 },
  skipped: { stroke: "var(--tone-ruledOut)", width: 0.6, dash: "1.4 1.2" },
};

interface Props {
  frame: GraphFrame;
  /** Seconds each change takes. Playback shortens it at high speed. */
  duration: number;
}

export function GraphStage({ frame, duration }: Props) {
  // Colours go in style, not in fill and stroke attributes: not every browser reads a CSS variable in an SVG attribute.
  const fade = { transitionProperty: "fill, stroke, stroke-width, opacity", transitionDuration: `${duration}s` };
  // Nodes are found by id, which for a tree is the value it holds.
  const byId = new Map(frame.nodes.map((node) => [node.id, node]));
  const where = (id: number) => byId.get(id)!;
  const current = frame.nodes.find((node) => node.tone === "current");
  // Notes under the nodes need a little more room below the bottom row.
  const hasNotes = frame.nodes.some((node) => node.note !== undefined);
  // A halo in the page colour keeps small text readable where it crosses a line.
  const halo = { paintOrder: "stroke", stroke: "var(--surface)", strokeWidth: 1.4, strokeLinejoin: "round" } as const;
  const strips: GraphStrip[] = frame.strips ?? [
    ...(frame.waiting ? [{ ...frame.waiting, tone: "waiting" as Tone }] : []),
    { label: frame.orderLabel ?? "Visited", hint: "in order", items: frame.order, tone: "visited", byPosition: false },
  ];

  /** Where an edge's line starts and ends. A directed edge stops short of its node, where the arrowhead begins. */
  const ends = (from: number, to: number) => {
    const a = where(from);
    const b = where(to);
    if (!frame.directed) return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, arrow: null };
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const [ux, uy] = [(b.x - a.x) / length, (b.y - a.y) / length];
    const tip = { x: b.x - ux * (RADIUS + 0.5), y: b.y - uy * (RADIUS + 0.5) };
    const base = { x: tip.x - ux * ARROW_LENGTH, y: tip.y - uy * ARROW_LENGTH };
    // Two decimals is far finer than a pixel in a 100-unit picture, and keeps the markup short.
    const point = (x: number, y: number) => `${round(x)},${round(y)}`;
    const arrow = `${point(tip.x, tip.y)} ${point(base.x - uy * ARROW_HALF, base.y + ux * ARROW_HALF)} ${point(base.x + uy * ARROW_HALF, base.y - ux * ARROW_HALF)}`;
    return { x1: round(a.x + ux * RADIUS), y1: round(a.y + uy * RADIUS), x2: round(base.x), y2: round(base.y), arrow };
  };

  return (
    <div className="flex h-full flex-col gap-3 pb-3">
      <div className="flex min-h-0 flex-1 flex-col gap-3 sm:flex-row sm:gap-4">
        <svg
          viewBox={hasNotes ? "0 0 100 86" : "0 0 100 82"}
          role="img"
          aria-label={`Graph of ${frame.nodes.length} nodes. ${current ? `Visiting ${current.id}. ` : ""}${strips.map((strip) => `${strip.label}: ${strip.items.join(", ") || "none"}.`).join(" ")}`}
          className="h-full min-h-0 w-full min-w-0 flex-1"
        >
          {frame.edges.map(({ from, to, tone }) => {
            const { x1, y1, x2, y2, arrow } = ends(from, to);
            const { stroke, width, dash } = edgeStyle[tone];
            return (
              <g key={`${from}-${to}`}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  strokeLinecap={dash ? "butt" : "round"}
                  className="ease-out"
                  style={{ ...fade, stroke, strokeWidth: width, strokeDasharray: dash }}
                />
                {arrow && <polygon points={arrow} className="ease-out" style={{ ...fade, fill: stroke, stroke: "none" }} />}
              </g>
            );
          })}
          {frame.edges.map(({ from, to, label }) =>
            label === undefined ? null : (
              <text
                key={`label ${from}-${to}`}
                x={(where(from).x + where(to).x) / 2}
                y={(where(from).y + where(to).y) / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={3.4}
                className="font-mono"
                style={{ ...halo, fill: "var(--muted)" }}
              >
                {label}
              </text>
            ),
          )}
          {frame.nodes.map(({ id, x, y, tone, note }) => (
            <g key={id}>
              {/* A soft ring marks the node being visited, so it stands out even from across the room. */}
              <circle
                cx={x}
                cy={y}
                r={RING}
                className="ease-out"
                style={{ ...fade, fill: "none", stroke: "var(--tone-current)", strokeWidth: 0.5, opacity: tone === "current" ? 0.6 : 0 }}
              />
              <circle
                cx={x}
                cy={y}
                r={RADIUS}
                className="ease-out"
                style={{
                  ...fade,
                  fill: tone === "idle" ? "var(--surface)" : `var(--tone-${tone})`,
                  stroke: tone === "idle" ? "var(--tone-idle)" : `var(--tone-${tone})`,
                  strokeWidth: 0.6,
                }}
              />
              <text
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={4.4}
                fontWeight={600}
                className="font-mono ease-out"
                style={{ ...fade, fill: tone === "idle" ? "var(--ink)" : "white" }}
              >
                {id}
              </text>
              {note !== undefined && (
                <text
                  x={x}
                  y={y + RADIUS + 3.4}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={3.4}
                  fontWeight={600}
                  className="font-mono"
                  style={{ ...halo, fill: "var(--ink)" }}
                >
                  {note}
                </text>
              )}
            </g>
          ))}
        </svg>
        {frame.matrix && <Matrix matrix={frame.matrix} duration={duration} />}
      </div>
      {strips.length > 0 && (
        <div className="grid shrink-0 gap-x-6 gap-y-2 px-2 sm:grid-cols-2">
          {strips.map((strip) => (
            <Strip key={strip.label} strip={strip} duration={duration} />
          ))}
        </div>
      )}
    </div>
  );
}

/** A row of small tiles, such as the queue or the visit order. Tiles slide in and out as the list changes. */
export function Strip({ strip: { label, hint, items, byPosition, tone }, duration }: { strip: GraphStrip; duration: number }) {
  const glide: Transition = { type: "spring", visualDuration: duration, bounce: 0.1 };
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs text-muted">
        <span className="font-medium text-ink">{label}</span>, {hint}
      </p>
      <ul aria-label={label} className="flex h-7 items-center gap-1 overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((item, position) => (
            <motion.li
              key={byPosition ? `${position}:${item}` : item}
              layout
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={glide}
              className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md px-1.5 font-mono text-xs font-semibold whitespace-nowrap text-white"
              style={{ backgroundColor: `var(--tone-${tone})` }}
            >
              {item}
            </motion.li>
          ))}
        </AnimatePresence>
        {items.length === 0 && <li className="text-xs text-muted">Empty</li>}
      </ul>
    </div>
  );
}

const cellSize = "size-7 sm:size-8";

/** Floyd-Warshall's table: row i, column j holds the distance from i to j. NaN is a cell not made yet. Plain CSS. */
function Matrix({ matrix: { values, through, target, parts, changed }, duration }: { matrix: DistanceMatrix; duration: number }) {
  const same = (a: [number, number] | null, i: number, j: number) => a !== null && a[0] === i && a[1] === j;
  const tone = (i: number, j: number) => {
    if (same(changed, i, j)) return "bg-(--tone-found) text-white";
    // The cell being improved matches the from and to nodes. The two it adds up both go through k, like k's node.
    if (same(target, i, j)) return "bg-(--tone-compare) text-white";
    if (parts.some((part) => same(part, i, j))) return "bg-(--tone-current) text-white";
    if (i === through || j === through) return "bg-(--tone-current)/15";
    return "bg-panel";
  };
  const fade = { transitionDuration: `${duration}s` };
  return (
    // Centred at its own width: stretched, the row numbers would drift away from their cells.
    <div className="flex shrink-0 flex-col items-center justify-center">
      <p className="mb-1 text-xs text-muted">
        <span className="font-medium text-ink">distance</span>, from row to column
      </p>
      <table aria-label="Distances from each node to each node" className="border-separate border-spacing-1 font-mono text-xs tabular-nums">
        <thead>
          <tr>
            <th aria-label="From" />
            {values.map((_, j) => (
              <th key={j} scope="col" className={`font-normal ${j === through ? "text-ink" : "text-muted"}`}>
                {j}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {values.map((row, i) => (
            <tr key={i}>
              <th scope="row" className={`pr-1 font-normal ${i === through ? "text-ink" : "text-muted"}`}>
                {i}
              </th>
              {row.map((value, j) => (
                <td key={j} className={`${cellSize} rounded-md text-center transition-colors ease-out ${tone(i, j)}`} style={fade}>
                  {Number.isNaN(value) ? "" : value === Infinity ? "∞" : value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
