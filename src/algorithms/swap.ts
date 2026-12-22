import type { CodeLine } from "@/engine/types";
import type { Bar, Item, SortFrame, Tone } from "./sort-frame";

/** The swap helper that bubble sort and selection sort both call. Every line has an id, so each one is a step. */
export const swapCode: CodeLine[] = [
  { text: "" },
  { text: "function swap(list, first, second) {" },
  { id: "hold", text: "  const temp = list[first];" },
  { id: "slideLeft", text: "  list[first] = list[second];" },
  { id: "place", text: "  list[second] = temp;" },
  { text: "}" },
];

/** The variables a sort that calls swap can show. Inside swap, temp, first and second are in scope. */
export interface SwapLocals {
  list: Item[];
  temp?: Item;
  first?: number;
  second?: number;
}

/**
 * Draws the list, with the value in temp waiting in the row below while swap runs.
 * Halfway through a swap the list holds the other value twice, so only its first copy is drawn.
 */
export function drawWithTemp(
  { list, temp, first, second }: SwapLocals,
  tone: (item: Item, slot: number, row: Bar["row"]) => Tone,
  comparisons: number,
): SortFrame {
  const bars: Bar[] = [];
  const placed = new Set<number>();
  const held = temp && first !== undefined && second !== undefined ? temp : undefined;
  const heldColumn = held && list[first!] === held ? first! : second!;

  list.forEach((item, slot) => {
    if (item === held || placed.has(item.id)) return;
    placed.add(item.id);
    bars.push({ id: item.id, value: item.value, slot, row: "list", tone: tone(item, slot, "list") });
  });
  if (held) bars.push({ id: held.id, value: held.value, slot: heldColumn, row: "result", tone: tone(held, heldColumn, "result") });

  return {
    bars: bars.sort((a, b) => a.id - b.id),
    groups: [],
    result: held ? { start: heldColumn, length: 1, label: "temp" } : null,
    comparisons,
  };
}
