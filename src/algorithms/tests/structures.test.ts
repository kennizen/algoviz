import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { record } from "@/engine/record";
import type { StructureInput } from "../structure";
import { structures } from "./every-page";
import { expectBareBones, expectFitsPanel, seededRandom } from "./test-helpers";

/** The arrowhead's length in the scene stage, 2.2, plus a little line before it. */
const ARROW_HEAD = 2.6;

// The pages' Random uses Math.random. Seeded here, so every run tests the same inputs.
const random = seededRandom(20261223);
beforeAll(() => {
  vi.spyOn(Math, "random").mockImplementation(random);
});
afterAll(() => {
  vi.restoreAllMocks();
});

/** The sample, the sample fitted to each operation, and random inputs for it. */
function inputsFor(structure: (typeof structures)[number], operation: string): StructureInput[] {
  const chosen = structure.operations.find((o) => o.id === operation)!;
  const inputs = [structure.sample, chosen.adapt ? chosen.adapt(structure.sample) : structure.sample];
  for (let n = 0; n < 40; n++) inputs.push(structure.random(operation));
  return inputs;
}

describe.each(structures)("$name", (structure) => {
  for (const operation of structure.operations) {
    describe.each(operation.variants)(`${operation.label}, $label`, (variant) => {
      it("explains every line it runs, and only points at lines that exist", () => {
        const ids = new Set(variant.code.map((line) => line.id).filter(Boolean));
        for (const input of inputsFor(structure, operation.id)) {
          expect(structure.check(input, operation.id)).toBeNull();
          const steps = record(variant, input);
          expect(steps.length).toBeGreaterThan(0);
          for (const step of steps) {
            expect(ids).toContain(step.line);
            expect(step.note.length).toBeGreaterThan(0);
            expect(step.note).not.toMatch(/undefined|NaN|\[object/);
          }
        }
      });

      it("draws every arrow longer than its head, so the tip meets the end of the line", () => {
        for (const input of inputsFor(structure, operation.id)) {
          for (const step of record(variant, input)) {
            for (const link of step.state.scene.links) {
              if (link.arrow) expect(Math.hypot(link.x2 - link.x1, link.y2 - link.y1), link.key).toBeGreaterThan(ARROW_HEAD);
            }
          }
        }
      });

      it("shows code with no built-in helpers that fits the panel", () => {
        expectBareBones(variant.code);
        expectFitsPanel(variant.code);
      });
    });
  }
});
