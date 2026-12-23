import { AnimatePresence, motion, type Transition } from "motion/react";
import { useId } from "react";
import type { LinkTone, SceneBox, SceneLink, StructureFrame } from "@/algorithms/scene";
import { Strip } from "./graph-stage";

const linkStyle: Record<LinkTone, { stroke: string; width: number; dash?: string }> = {
  idle: { stroke: "var(--tone-idle)", width: 0.5 },
  active: { stroke: "var(--tone-compare)", width: 0.75 },
  done: { stroke: "var(--tone-visited)", width: 0.7 },
  skipped: { stroke: "var(--tone-ruledOut)", width: 0.5, dash: "1.2 1" },
};

/** How long an arrowhead is, in the picture's units. */
const ARROW = 2.2;
/** The arrowhead starts this far before the line's end, so the line runs a little way under it and no seam shows. */
const OVERLAP = 0.3;

/**
 * Where to stop drawing a line that ends in an arrowhead. The head sits on the end of the line,
 * so the line stops short by the head's length, and the tip lands exactly on the link's end point.
 */
function lineEnd(link: SceneLink) {
  const dx = link.x2 - link.x1;
  const dy = link.y2 - link.y1;
  const length = Math.hypot(dx, dy);
  if (!link.arrow || length <= ARROW) return { x2: link.x2, y2: link.y2 };
  const back = (ARROW - OVERLAP) / length;
  return { x2: Math.round((link.x2 - dx * back) * 100) / 100, y2: Math.round((link.y2 - dy * back) * 100) / 100 };
}

/** Light tones are too pale for white text, so their text stays dark. */
const darkText = new Set(["idle", "ruledOut"]);

interface Props {
  frame: StructureFrame;
  /** Seconds each move takes. Playback shortens it at high speed. */
  duration: number;
}

/** Draws any data structure: boxes, the links between them and the names of pointers, with tiles underneath. */
export function SceneStage({ frame: { scene, strips, description }, duration }: Props) {
  const markers = useId();
  // Colours change with plain CSS. Moves use a soft spring with very little bounce.
  const fade = { transitionProperty: "fill, stroke, stroke-width, opacity", transitionDuration: `${duration}s` };
  const glide: Transition = { type: "spring", visualDuration: duration, bounce: 0.1 };
  const appear: Transition = { duration: duration * 0.6 };
  // A thin outline in the card's colour keeps a name readable where a line runs behind it.
  const halo = { paintOrder: "stroke", stroke: "var(--surface)", strokeWidth: 0.9, strokeLinejoin: "round" } as const;

  return (
    <div className="flex h-full flex-col gap-3 pb-3">
      <svg
        viewBox={`0 0 ${scene.width} ${scene.height}`}
        role="img"
        aria-label={description}
        className="min-h-0 w-full flex-1"
      >
        <defs>
          {/* One arrowhead for each kind of link. Markers turn with their line, so they follow it as it moves. */}
          {Object.entries(linkStyle).map(([tone, { stroke }]) => (
            <marker
              key={tone}
              id={`${markers}-${tone}`}
              viewBox="0 0 10 10"
              refX={(OVERLAP / ARROW) * 10}
              refY="5"
              markerWidth={ARROW}
              markerHeight={ARROW}
              markerUnits="userSpaceOnUse"
              orient="auto"
            >
              <path d="M0,0 L10,5 L0,10 z" style={{ fill: stroke }} />
            </marker>
          ))}
        </defs>
        <AnimatePresence initial={false}>
          {scene.links.map((link) => {
            const { stroke, width, dash } = linkStyle[link.tone];
            const { x2, y2 } = lineEnd(link);
            return (
              <motion.line
                key={`link ${link.key}`}
                initial={{ opacity: 0, x1: link.x1, y1: link.y1, x2, y2 }}
                animate={{ opacity: 1, x1: link.x1, y1: link.y1, x2, y2 }}
                exit={{ opacity: 0 }}
                transition={{ ...glide, opacity: appear }}
                markerEnd={link.arrow ? `url(#${markers}-${link.tone})` : undefined}
                strokeLinecap="round"
                style={{ ...fade, stroke, strokeWidth: width, strokeDasharray: dash }}
              />
            );
          })}
          {scene.boxes.map((box) => (
            <motion.g
              key={`box ${box.key}`}
              initial={{ opacity: 0, x: box.x, y: box.y }}
              animate={{ opacity: 1, x: box.x, y: box.y }}
              exit={{ opacity: 0 }}
              transition={{ ...glide, opacity: appear }}
            >
              <Box box={box} fade={fade} glide={glide} />
            </motion.g>
          ))}
          {scene.labels.map((label) => (
            <motion.text
              key={`label ${label.key}`}
              initial={{ opacity: 0, x: label.x, y: label.y }}
              animate={{ opacity: 1, x: label.x, y: label.y }}
              exit={{ opacity: 0 }}
              transition={{ ...glide, opacity: appear }}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={2.9}
              fontWeight={label.tone ? 600 : 400}
              className="font-mono"
              style={{ ...halo, fill: label.tone ? `var(--tone-${label.tone})` : "var(--muted)" }}
            >
              {label.text}
            </motion.text>
          ))}
        </AnimatePresence>
      </svg>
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

/** One box, drawn around its own centre. A box split into cells draws a line between each pair. */
function Box({ box, fade, glide }: { box: SceneBox; fade: React.CSSProperties; glide: Transition }) {
  const { w, h, tone, empty } = box;
  const fill = empty ? "transparent" : tone === "idle" ? "var(--surface)" : `var(--tone-${tone})`;
  const stroke = empty || tone === "idle" ? "var(--tone-idle)" : `var(--tone-${tone})`;
  const ink = darkText.has(tone) || empty ? "var(--ink)" : "white";
  const fontSize = Math.min(h * 0.46, 4.2);
  const shape = { ...fade, fill, stroke, strokeWidth: 0.5, strokeDasharray: empty ? "1.2 1" : undefined };

  return (
    <>
      {box.round ? (
        <circle r={w / 2} style={shape} />
      ) : (
        <motion.rect
          initial={false}
          animate={{ x: -w / 2, width: w }}
          transition={glide}
          y={-h / 2}
          height={h}
          rx={1.2}
          style={shape}
        />
      )}
      {box.cells ? (
        box.cells.map((cell, n) => {
          const cellWidth = w / box.cells!.length;
          const left = -w / 2 + n * cellWidth;
          return (
            <g key={n}>
              {/* A cell in play gets its own colour, inset so the node's outline stays whole. */}
              <rect
                x={left + 0.4}
                y={-h / 2 + 0.4}
                width={cellWidth - 0.8}
                height={h - 0.8}
                rx={0.8}
                style={{ ...fade, fill: cell.tone === "idle" ? "transparent" : `var(--tone-${cell.tone})` }}
              />
              {n > 0 && <line x1={left} x2={left} y1={-h / 2} y2={h / 2} style={{ stroke: "var(--tone-idle)", strokeWidth: 0.4 }} />}
              <text
                x={left + cellWidth / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={fontSize}
                fontWeight={600}
                className="font-mono"
                style={{ ...fade, fill: cell.tone === "idle" ? "var(--ink)" : "white" }}
              >
                {cell.text}
              </text>
            </g>
          );
        })
      ) : (
        <text
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={fontSize}
          fontWeight={600}
          className="font-mono"
          style={{ ...fade, fill: ink }}
        >
          {box.text}
        </text>
      )}
      {box.caption !== undefined && (
        <text
          y={h / 2 + 2.6}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={2.6}
          className="font-mono"
          style={{ fill: "var(--muted)" }}
        >
          {box.caption}
        </text>
      )}
    </>
  );
}
