import { AnimatePresence, motion, type Transition } from "motion/react";
import type { SortFrame } from "@/algorithms/sort-frame";
import { MAX_VALUE } from "@/engine/parse-numbers";

/** Space above the tallest bar, so a lifted bar stays inside its row. In pixels, like the other sizes here. */
const HEADROOM = 16;
const LIFT = 10;
/** Room under a bar for its value. */
const FOOT = 28;
/** Room under the second row for its label, such as "temp" or "Result". */
const LABEL_ROOM = 24;
/** Space between a grey panel's edge and the bars inside it. Narrow bars get less, so they stay wide enough to see. */
const PANEL_EDGE = "min(8px, 20%)";
/** How far each panel is pulled in from its columns, so two panels side by side keep a gap (Tailwind's px-0.5). */
const PANEL_INSET = "2px";

/**
 * Side padding for a bar that sits inside a panel. The bars in a panel keep one width and the usual gap
 * between them, and the first and last keep PANEL_EDGE from the panel's edges.
 * `--pad` is half the gap between two bars. Percentages are of the bar's column.
 */
function panelPadding(index: number, length: number) {
  const spare = `(${PANEL_INSET} + ${PANEL_EDGE} - var(--pad))`;
  return {
    paddingLeft: `calc(${PANEL_INSET} + ${PANEL_EDGE} - ${spare} * ${(2 * index) / length})`,
    paddingRight: `calc(2 * var(--pad) - ${PANEL_INSET} - ${PANEL_EDGE} + ${spare} * ${(2 * (index + 1)) / length})`,
  };
}

interface Props {
  frame: SortFrame;
  usesResultRow: boolean;
  /** Seconds each move takes. Playback shortens it at high speed. */
  duration: number;
}

export function SortStage({ frame, usesResultRow, duration }: Props) {
  const { bars, groups, result, target } = frame;
  // Dashed boxes in the second row: bucket sort's buckets, or the one result box.
  const boxes = frame.boxes ?? (result ? [result] : []);
  const scale = frame.maxValue ?? MAX_VALUE;
  const count = bars.length;
  // Everything is sized from the stage's own height, so the bars grow and shrink with the space they get.
  const row = usesResultRow ? `calc((100% - ${LABEL_ROOM}px) / 2)` : "100%";
  const width = `${100 / count}%`;
  const columns = (n: number) => `${(n / count) * 100}%`;
  // Percentages of a bar's own size: one slot across is 100% of its width, one row down is 100% of its height.
  const slotX = (slot: number) => `${slot * 100}%`;
  const glide: Transition = { type: "spring", visualDuration: duration, bounce: 0.12 };
  const fade: Transition = { duration: duration * 0.6 };

  const listed = [...bars].sort((a, b) => (a.row === b.row ? a.slot - b.slot : a.row === "list" ? -1 : 1));
  const valuesIn = (rowName: string) => listed.filter((bar) => bar.row === rowName).map((bar) => bar.value).join(", ");

  return (
    <div
      role="img"
      aria-label={`List: ${valuesIn("list") || "empty"}.${boxes.length > 0 ? ` ${boxes.map((box) => box.label).join(", ")}: ${valuesIn("result") || "empty"}.` : ""}${target !== undefined ? ` Looking for ${target}.` : ""}`}
      className="relative h-full [--pad:4px] sm:[--pad:8px]"
    >
      <AnimatePresence initial={false}>
        {groups.map((group) => (
          <motion.div
            key={group.start}
            className="absolute px-0.5"
            style={{ top: 0, height: row }}
            initial={{ opacity: 0, left: columns(group.start), width: columns(group.length) }}
            animate={{ opacity: 1, left: columns(group.start), width: columns(group.length) }}
            exit={{ opacity: 0 }}
            transition={{ ...glide, opacity: fade }}
          >
            <div className="h-full rounded-2xl bg-panel" />
          </motion.div>
        ))}
        {boxes.map((box) => (
          <motion.div
            key={box.label}
            className="absolute px-0.5"
            style={{ top: `calc(${row} + 8px)`, height: `calc(${row} - 8px)` }}
            initial={{ opacity: 0, left: columns(box.start), width: columns(box.length) }}
            animate={{ opacity: 1, left: columns(box.start), width: columns(box.length) }}
            exit={{ opacity: 0 }}
            transition={{ ...glide, opacity: fade }}
          >
            <div className="h-full rounded-2xl border border-dashed border-muted" />
            {/* Under the box, where no bar reaches, and free to be wider than a one-column box. */}
            <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap text-xs text-muted">
              {box.label}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>

      {target !== undefined && (
        // The height a bar holding the target would reach, so each bar can be read against it.
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 z-3 border-t border-dashed border-ink/45 transition-[top] ease-out"
          style={{
            top: `calc(${HEADROOM}px + (${row} - ${HEADROOM + FOOT}px) * ${1 - target / scale})`,
            transitionDuration: `${duration}s`,
          }}
        >
          <span className="absolute bottom-full right-0 mb-0.5 rounded bg-surface/85 px-1 text-xs text-muted">
            Looking for <span className="font-mono text-ink">{target}</span>
          </span>
        </div>
      )}

      {bars.map((bar) => {
        // Only the main row lifts. In the second row a lift would poke out of the dashed box.
        const lifted = bar.row === "list" && (bar.tone === "compare" || bar.tone === "current");
        const panel = bar.row === "list" ? groups.find((g) => bar.slot >= g.start && bar.slot < g.start + g.length) : undefined;
        const padding = panel
          ? panelPadding(bar.slot - panel.start, panel.length)
          : { paddingLeft: "var(--pad)", paddingRight: "var(--pad)" };
        return (
          <motion.div
            key={bar.id}
            className="absolute left-0 top-0"
            style={{ width, height: row, zIndex: lifted ? 2 : 1 }}
            initial={false}
            animate={{ x: slotX(bar.slot), y: bar.row === "result" ? "100%" : "0%" }}
            transition={glide}
          >
            <motion.div
              className="flex h-full flex-col ease-out"
              style={{ ...padding, transitionProperty: "padding", transitionDuration: `${duration}s` }}
              initial={false}
              animate={{ y: lifted ? -LIFT : 0 }}
              transition={glide}
            >
              <div className="shrink-0" style={{ height: HEADROOM }} />
              <div className="relative min-h-0 flex-1">
                <div
                  className="absolute inset-x-0 bottom-0 rounded-lg transition-colors ease-out"
                  style={{
                    height: `max(6px, ${(bar.value / scale) * 100}%)`,
                    backgroundColor: `var(--tone-${bar.tone})`,
                    transitionDuration: `${duration}s`,
                  }}
                />
              </div>
              <span className="shrink-0 pt-1 text-center font-mono text-xs tabular-nums" style={{ height: FOOT }}>
                {bar.value}
              </span>
            </motion.div>
          </motion.div>
        );
      })}
    </div>
  );
}
