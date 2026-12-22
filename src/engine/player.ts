import { createStore } from "zustand/vanilla";
import type { Step } from "./types";

export const SPEEDS = [0.5, 1, 2, 4, 8, 16] as const;
export type Speed = (typeof SPEEDS)[number];

/** Time each step stays on screen at 1x. */
export const BASE_DELAY_MS = 1000;

export interface PlayerState<State> {
  steps: Step<State>[];
  index: number;
  playing: boolean;
  speed: Speed;
  load: (steps: Step<State>[]) => void;
  toggle: () => void;
  /** Moves by hand, which always pauses. */
  seek: (index: number) => void;
  /** Moves one step as part of playback, and stops at the end. */
  tick: () => void;
  setSpeed: (speed: Speed) => void;
}

/** Knows nothing about any algorithm, so every visualizer can share it. */
export function createPlayer<State>(initial: Step<State>[]) {
  return createStore<PlayerState<State>>()((set) => ({
    steps: initial,
    index: 0,
    playing: false,
    speed: 1,
    load: (steps) => set({ steps, index: 0, playing: false }),
    toggle: () =>
      set((s) => {
        if (s.playing) return { playing: false };
        if (s.steps.length < 2) return s;
        const atEnd = s.index >= s.steps.length - 1;
        return { playing: true, index: atEnd ? 0 : s.index };
      }),
    seek: (index) =>
      set((s) => ({
        playing: false,
        index: Math.max(0, Math.min(index, s.steps.length - 1)),
      })),
    tick: () =>
      set((s) => {
        const last = s.steps.length - 1;
        const index = Math.min(s.index + 1, last);
        return { index, playing: s.playing && index < last };
      }),
    setSpeed: (speed) => set({ speed }),
  }));
}
