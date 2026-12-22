import { useEffect } from "react";
import { useStore, type StoreApi } from "zustand";
import { BASE_DELAY_MS, type PlayerState } from "@/engine/player";

/** Drives the clock and keyboard for a player. Call it once per player. */
export function usePlayback<State>(player: StoreApi<PlayerState<State>>) {
  const index = useStore(player, (s) => s.index);
  const playing = useStore(player, (s) => s.playing);
  const speed = useStore(player, (s) => s.speed);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => player.getState().tick(), BASE_DELAY_MS / speed);
    return () => clearTimeout(timer);
  }, [player, playing, index, speed]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // Leave the keys alone while a control that uses them has focus.
      const target = event.target as HTMLElement;
      const onSlider = target.matches('input[type="range"]');
      if (target.closest("input, select, textarea") && !(onSlider && event.key === " ")) return;
      if (event.key === " " && target.closest("button")) return;
      const { index, steps, seek, toggle } = player.getState();
      const actions: Record<string, () => void> = {
        " ": toggle,
        ArrowLeft: () => seek(index - 1),
        ArrowRight: () => seek(index + 1),
        Home: () => seek(0),
        End: () => seek(steps.length - 1),
      };
      const action = actions[event.key];
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [player]);
}
