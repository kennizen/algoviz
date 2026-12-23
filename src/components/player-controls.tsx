import { useStore, type StoreApi } from "zustand";
import { SPEEDS, type PlayerState } from "@/engine/player";
import { Segmented } from "./segmented";
import { Tooltip } from "./tooltip";

const speedOptions = SPEEDS.map((value) => ({ value, label: `${value}x` }));

const button =
  "h-11 rounded-xl border border-line bg-surface px-4 text-sm font-medium transition-colors hover:border-muted disabled:text-muted disabled:opacity-60 disabled:hover:border-line";

export function PlayerControls<State>({ player }: { player: StoreApi<PlayerState<State>> }) {
  // Only the values drawn here, so a new list of steps alone does not redraw the controls.
  const index = useStore(player, (s) => s.index);
  const stepCount = useStore(player, (s) => s.steps.length);
  const playing = useStore(player, (s) => s.playing);
  const speed = useStore(player, (s) => s.speed);
  const { toggle, seek, setSpeed } = player.getState();
  const last = stepCount - 1;

  return (
    <div className="space-y-4 lg:space-y-2">
      <div className="flex items-center gap-4">
        <input
          type="range"
          min={0}
          max={last}
          value={index}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Step"
          aria-valuetext={`Step ${index + 1} of ${stepCount}`}
          className="step-slider h-6 min-w-0 flex-1"
          // How much of the track is filled. The stylesheet draws the rest in a light grey.
          style={{ "--progress": `${last > 0 ? (index / last) * 100 : 0}%` } as React.CSSProperties}
        />
        <span className="shrink-0 font-mono text-sm tabular-nums text-muted">
          {index + 1} / {stepCount}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Tooltip
          align="start"
          label={
            playing ? "Pause on this step (Space)"
            : index === last ? "Play again from the start (Space)"
            : "Play every step in order (Space)"
          }
        >
          <button
            type="button"
            onClick={toggle}
            className="h-11 w-24 rounded-xl bg-accent text-sm font-medium text-on-accent transition-opacity hover:opacity-85"
          >
            {playing ? "Pause" : index === last ? "Replay" : "Play"}
          </button>
        </Tooltip>
        <Tooltip label="Go back one step (←)">
          <button type="button" className={button} disabled={index === 0} onClick={() => seek(index - 1)}>
            Back
          </button>
        </Tooltip>
        <Tooltip label="Go forward one step (→)">
          <button type="button" className={button} disabled={index === last} onClick={() => seek(index + 1)}>
            Next
          </button>
        </Tooltip>
        <div className="sm:ml-auto">
          <Tooltip label="How fast the steps play" align="end">
            <Segmented legend="Playback speed" options={speedOptions} value={speed} onChange={setSpeed} />
          </Tooltip>
        </div>
      </div>
    </div>
  );
}
