import type { GraphStrip } from "./graph-frame";
import type { Tone } from "./sort-frame";

/**
 * A picture of a data structure, in the units of a box `width` wide and `height` tall.
 * Every part has a key. A part that keeps its key between steps glides to its new place.
 */

/** A box: an array cell, a list node, a tree node. x and y are its centre. */
export interface SceneBox {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  tone: Tone;
  /** A circle, for a tree node. A rounded box if left out. */
  round?: boolean;
  /** An empty place, such as an unused array cell: a dashed outline with nothing in it. */
  empty?: boolean;
  /** Small text under the box, such as the index of an array cell. */
  caption?: string;
  /** A node that holds several keys, such as a B-tree's: the box is split into one cell for each. */
  cells?: { text: string; tone: Tone }[];
}

/** idle is a plain link. active is the one in play. done is a link already used. skipped is faint and dashed. */
export type LinkTone = "idle" | "active" | "done" | "skipped";

/** A line from one point to another, with an arrowhead at the end when `arrow` is set. */
export interface SceneLink {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  tone: LinkTone;
  arrow: boolean;
}

/** A word on the picture, such as "head", "null" or a pointer's name. */
export interface SceneLabel {
  key: string;
  x: number;
  y: number;
  text: string;
  /** A tone draws the text in that colour, for a pointer. Muted grey if left out. */
  tone?: Tone;
}

export interface Scene {
  width: number;
  height: number;
  boxes: SceneBox[];
  links: SceneLink[];
  labels: SceneLabel[];
}

/** One picture of a data structure, with the rows of tiles under it and the running total. */
export interface StructureFrame {
  scene: Scene;
  /** The picture in words, for screen readers, such as "Stack, bottom to top: 4, 9". */
  description: string;
  strips: GraphStrip[];
  count: { value: number; label: string };
}

export const emptyScene = (width: number, height: number): Scene => ({ width, height, boxes: [], links: [], labels: [] });

/** Where a line from one box to another should start and end: on the edges of the boxes, not their centres. */
export function edgePoints(from: SceneBox, to: SceneBox, gap = 0.6) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / length, dy / length];
  const reach = (box: SceneBox) => {
    if (box.round) return box.w / 2 + gap;
    // How far a ray from the centre travels before it leaves the box.
    const tx = ux === 0 ? Infinity : box.w / 2 / Math.abs(ux);
    const ty = uy === 0 ? Infinity : box.h / 2 / Math.abs(uy);
    return Math.min(tx, ty) + gap;
  };
  const a = reach(from);
  const b = reach(to);
  return { x1: from.x + ux * a, y1: from.y + uy * a, x2: to.x - ux * b, y2: to.y - uy * b };
}

/** A link between two boxes, edge to edge. */
export function linkBetween(key: string, from: SceneBox, to: SceneBox, tone: LinkTone, arrow = true): SceneLink {
  return { key, ...edgePoints(from, to), tone, arrow };
}

export type Side = "above" | "below" | "left" | "right";

/**
 * A pointer's name beside a box, with a short arrow to it, such as "top" or "head".
 * Several pointers on one side of a box stack up, so pass each one's place in the stack as `level`.
 */
export function pointerAt(
  name: string,
  box: SceneBox,
  side: Side,
  tone: Tone = "current",
  level = 0,
): { label: SceneLabel; link: SceneLink } {
  const key = `pointer ${name}`;
  if (side === "left" || side === "right") {
    const sign = side === "left" ? -1 : 1;
    const edge = box.x + sign * (box.w / 2);
    // Names are about 1.8 units wide a letter, so the text keeps clear of its arrow.
    const textX = edge + sign * (5 + name.length * 0.9);
    const y = box.y + level * 3.6;
    return {
      label: { key, x: textX, y, text: name, tone },
      link: { key, x1: textX - sign * (name.length * 0.9 + 0.8), y1: y, x2: edge + sign * 0.6, y2: box.y, tone: "active", arrow: true },
    };
  }
  const sign = side === "above" ? -1 : 1;
  const edge = box.y + sign * (box.h / 2 + (box.caption && side === "below" ? 3.2 : 0));
  const textY = edge + sign * (5.2 + level * 3.6);
  return {
    label: { key, x: box.x, y: textY, text: name, tone },
    link: { key, x1: box.x, y1: textY - sign * 1.8, x2: box.x, y2: edge + sign * 0.6, tone: "active", arrow: true },
  };
}

/** A strip of tiles under the picture, such as the value being added. */
export function strip(label: string, hint: string, items: (number | string)[], tone: Tone): GraphStrip {
  return { label, hint, items, tone, byPosition: true };
}

/** The rectangle a pointer's name and arrow cover, to keep it clear of other boxes and names. */
function pointerArea(label: SceneLabel, link: SceneLink) {
  const half = label.text.length * 0.9 + 0.4;
  return {
    left: Math.min(label.x - half, link.x1, link.x2),
    right: Math.max(label.x + half, link.x1, link.x2),
    top: Math.min(label.y - 1.8, link.y1, link.y2),
    bottom: Math.max(label.y + 1.8, link.y1, link.y2),
  };
}

type Area = ReturnType<typeof pointerArea>;

function overlaps(a: Area, b: Area) {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function boxArea(box: SceneBox): Area {
  return { left: box.x - box.w / 2, right: box.x + box.w / 2, top: box.y - box.h / 2, bottom: box.y + box.h / 2 };
}

/**
 * Puts several pointers on boxes, stacking the ones that share a box so their names never overlap.
 * A mark may list several sides: it takes the first one where its name keeps clear of the other boxes and names.
 * When none of its sides fits inside the picture, it tries the others, so a name is never cut off at the edge.
 */
export function pointers(
  scene: Scene,
  marks: { name: string; box: SceneBox | undefined; side: Side | Side[]; tone?: Tone; key?: string }[],
) {
  const used = new Map<string, number>();
  const taken: Area[] = [];
  for (const { name, box, side, tone, key } of marks) {
    if (!box) continue;
    const listed = typeof side === "string" ? [side] : side;
    const others = (["below", "above", "right", "left"] as const).filter((option) => !listed.includes(option));
    const options = [...listed, ...others].map((option, n) => {
      const place = `${box.key} ${option}`;
      const level = used.get(place) ?? 0;
      const { label, link } = pointerAt(name, box, option, tone, level);
      // A name stacked above or below another shares its arrow, so only the name itself needs room.
      const vertical = option === "above" || option === "below";
      const area = pointerArea(label, vertical && level > 0 ? { ...link, x1: label.x, y1: label.y, x2: label.x, y2: label.y } : link);
      const inside = area.left >= 0 && area.right <= scene.width && area.top >= 0 && area.bottom <= scene.height;
      const clear =
        inside &&
        !taken.some((other) => overlaps(area, other)) &&
        !scene.boxes.some((other) => other !== box && overlaps(area, boxArea(other)));
      return { label, link, place, area, inside, clear, mine: n < listed.length };
    });
    // A side the mark asked for, clear if it can be. The other sides only when none it asked for fits in the picture.
    const chosen =
      options.find((o) => o.mine && o.clear) ??
      options.find((o) => o.mine && o.inside) ??
      options.find((o) => o.clear) ??
      options.find((o) => o.inside) ??
      options[0];
    const { label, link, place, area } = chosen;
    used.set(place, (used.get(place) ?? 0) + 1);
    taken.push(area);
    // A pointer whose name changes, such as "size 3" to "size 4", keeps its key so it glides instead of fading.
    if (key) {
      label.key = `pointer ${key}`;
      link.key = `pointer ${key}`;
    }
    scene.labels.push(label);
    // Names stacked above or below a box share the first one's arrow: a second arrow would run behind the first name.
    const stacked = (place.endsWith(" above") || place.endsWith(" below")) && (used.get(place) ?? 0) > 1;
    if (!stacked) scene.links.push(link);
  }
}

/** A binary tree's node as the layout needs it: a key for the picture, and its two children. */
export interface LayoutNode {
  key: string;
  left: LayoutNode | null;
  right: LayoutNode | null;
}

/**
 * Where each node of a binary tree sits: each level splits its parent's width in two, so a tree never overlaps itself.
 * Returns each node's centre, by key, and the parent of each child.
 */
export function binaryLayout(root: LayoutNode | null, width: number, top: number, levelGap: number) {
  const places = new Map<string, { x: number; y: number; depth: number }>();
  const parents: [string, string][] = [];
  const place = (node: LayoutNode | null, depth: number, from: number, to: number, parent: string | null) => {
    if (!node) return;
    const x = (from + to) / 2;
    places.set(node.key, { x, y: top + depth * levelGap, depth });
    if (parent !== null) parents.push([parent, node.key]);
    place(node.left, depth + 1, from, x, node.key);
    place(node.right, depth + 1, x, to, node.key);
  };
  place(root, 0, 0, width, null);
  return { places, parents };
}

/** A row or column of cells, such as an array. A cell with no text is drawn empty. Keys are by index, so cells stay put. */
export function cells(options: {
  prefix: string;
  count: number;
  at: (index: number) => { x: number; y: number };
  w: number;
  h: number;
  text: (index: number) => string | null;
  tone: (index: number) => Tone;
  caption?: (index: number) => string | undefined;
}): SceneBox[] {
  const boxes: SceneBox[] = [];
  for (let index = 0; index < options.count; index++) {
    const text = options.text(index);
    boxes.push({
      key: `${options.prefix} ${index}`,
      ...options.at(index),
      w: options.w,
      h: options.h,
      text: text ?? "",
      empty: text === null,
      tone: text === null ? "idle" : options.tone(index),
      caption: options.caption?.(index),
    });
  }
  return boxes;
}
