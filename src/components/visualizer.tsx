import { motion } from "motion/react";
import { useCallback, useId, useState, type ReactNode } from "react";
import { useStore, type StoreApi } from "zustand";
import type { PageAlgorithm } from "@/algorithms/sort-frame";
import { BASE_DELAY_MS, createPlayer, type PlayerState } from "@/engine/player";
import type { CodeLine } from "@/engine/types";
import { record } from "@/engine/record";
import { CodePanel } from "./code-panel";
import { InputSlot } from "./input-slot";
import { PlayerControls } from "./player-controls";
import { Segmented } from "./segmented";
import { Tooltip } from "./tooltip";
import { usePlayback } from "./use-playback";

interface Props<Input, State> {
  algorithm: PageAlgorithm<Input, State>;
  initial: Input;
  /** The picture of one step. Each move should take `duration` seconds. */
  stage: (state: State, duration: number) => ReactNode;
  /** The running total beside the sentence, such as how many values were compared. */
  count: (state: State) => { value: number; label: string };
  /** More facts for the header, after the time and space. Each one a <div> with a <dt> and a <dd>. */
  facts?: ReactNode;
  /**
   * The form under the animation. It calls run with the new input.
   * It also gets the input now playing and the operation chosen, for data structures.
   */
  input: (run: (next: Input) => void, now: { current: Input; operation: string }) => ReactNode;
}

/** The page for every algorithm: the animation, its sentence, the controls, the code and the input. */
export function Visualizer<Input, State>({ algorithm, initial, stage, count, facts, input }: Props<Input, State>) {
  // An algorithm is a data structure with one operation: itself.
  const operations = algorithm.operations ?? [{ id: "run", label: algorithm.name, time: algorithm.time, variants: algorithm.variants }];
  const [operationId, setOperationId] = useState(operations[0].id);
  const operation = operations.find((o) => o.id === operationId) ?? operations[0];
  const [variantId, setVariantId] = useState(algorithm.pageVariant ?? operation.variants[0].id);
  // An operation without the chosen version, such as no recursive one, plays its first. The choice is kept for the next.
  const variantOf = (of: typeof operation) => of.variants.find((v) => v.id === variantId) ?? of.variants[0];
  const variant = variantOf(operation);
  const [current, setCurrent] = useState(initial);
  const [player] = useState(() => createPlayer(record(variant, initial)));
  // The page reads no step itself. Only the parts that change with each step subscribe to it, below.
  usePlayback(player);

  /** Below xl the code sits behind a "Show code" button. From xl up it is always shown. */
  const [codeOpen, setCodeOpen] = useState(false);
  const codeId = useId();

  // Steps point at lines of one listing, so switching the code also switches the animation.
  const chooseVariant = (id: string) => {
    const next = operation.variants.find((v) => v.id === id) ?? operation.variants[0];
    setVariantId(next.id);
    player.getState().load(record(next, current));
  };

  // A new operation plays at once, on the same structure, with its argument fitted to it.
  const chooseOperation = (id: string) => {
    const next = operations.find((o) => o.id === id) ?? operations[0];
    const input = next.adapt ? next.adapt(current) : current;
    setOperationId(next.id);
    setCurrent(input);
    player.getState().load(record(variantOf(next), input));
  };

  // Kept the same between renders, so the input form does not redraw on every step.
  const run = useCallback(
    (next: Input) => {
      setCurrent(next);
      player.getState().load(record(variant, next));
    },
    [player, variant],
  );

  const variantOptions = operation.variants.map((v) => ({ value: v.id, label: v.label }));
  const operationOptions = operations.map((o) => ({ value: o.id, label: o.label }));

  return (
    // From lg up the page is exactly the window's height and never scrolls. The bars take whatever height is left.
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className="mx-auto max-w-4xl lg:flex lg:h-full lg:flex-col xl:max-w-7xl"
    >
      <title>{`${algorithm.name} | Algo Visualizer`}</title>
      <header className="mb-7 flex flex-wrap items-end justify-between gap-x-12 gap-y-3 lg:mb-4 lg:shrink-0">
        <div className="max-w-xl">
          <h1 className="text-3xl font-semibold tracking-tight lg:text-2xl">{algorithm.name}</h1>
          <p className="mt-1.5 text-muted lg:mt-1 lg:text-sm">{algorithm.summary}</p>
        </div>
        <dl className="flex gap-7 text-sm lg:gap-6">
          <div><dt className="text-muted">Best time</dt><dd className="font-mono">{operation.time.best}</dd></div>
          <div><dt className="text-muted">Worst time</dt><dd className="font-mono">{operation.time.worst}</dd></div>
          <div><dt className="text-muted">Extra space</dt><dd className="font-mono">{variant.space}</dd></div>
          {facts}
        </dl>
      </header>

      {/* One column below xl. From xl up the code gets its own column on the right, beside both rows. */}
      <div className="flex flex-col gap-8 lg:min-h-0 lg:flex-1 lg:gap-4 xl:grid xl:grid-cols-[minmax(0,1fr)_29rem] xl:grid-rows-[minmax(0,1fr)_auto] xl:gap-x-8">
        <section aria-label="Visualization" className="flex min-w-0 flex-col gap-5 lg:min-h-0 lg:flex-1 lg:gap-3 xl:col-start-1 xl:row-start-1">
          <StageCard player={player} stage={stage} count={count} />
          <ul className="flex shrink-0 flex-wrap gap-x-5 gap-y-1 text-sm text-muted lg:text-xs">
            {algorithm.legend.map(({ tone, label }) => (
              <li key={tone} className="flex items-center gap-2">
                <span aria-hidden className="size-3 rounded-sm" style={{ backgroundColor: `var(--tone-${tone})` }} />
                {label}
              </li>
            ))}
          </ul>
          <div className="shrink-0">
            <PlayerControls player={player} />
          </div>
        </section>

        <aside aria-label="Code" className="min-w-0 lg:shrink-0 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:flex xl:min-h-0 xl:flex-col">
          <button
            type="button"
            aria-expanded={codeOpen}
            aria-controls={codeId}
            onClick={() => setCodeOpen((was) => !was)}
            className="h-11 rounded-xl border border-line bg-surface px-4 text-sm font-medium transition-colors hover:border-muted lg:h-9 xl:hidden"
          >
            {codeOpen ? "Hide code" : "Show code"}
          </button>
          <div id={codeId} className={`${codeOpen ? "mt-4 flex lg:mt-3" : "hidden"} flex-col gap-3 xl:mt-0 xl:flex xl:min-h-0 xl:flex-1`}>
            <div className="flex shrink-0 items-center justify-between gap-4">
              <h2 className="text-sm font-medium">Code</h2>
              {variantOptions.length > 1 ? (
                <Tooltip label="Changes both the code and the animation" align="end">
                  <Segmented legend="Version" options={variantOptions} value={variant.id} onChange={chooseVariant} />
                </Tooltip>
              ) : (
                // Just the one version: show its pill, with nothing to switch to, so no tooltip.
                <Segmented legend="Version" options={variantOptions} value={variant.id} onChange={chooseVariant} />
              )}
            </div>
            <LiveCode player={player} code={variant.code} />
          </div>
        </aside>

        <div className="flex flex-col gap-3 lg:shrink-0 xl:col-start-1 xl:row-start-2">
          {operationOptions.length > 1 ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="text-sm font-medium">Operation</span>
              <Tooltip label="Changes both the code and the animation" align="start">
                <Segmented legend="Operation" options={operationOptions} value={operation.id} onChange={chooseOperation} />
              </Tooltip>
            </div>
          ) : null}
          <InputSlot input={input} run={run} current={current} operation={operation.id} />
        </div>
      </div>
    </motion.div>
  );
}

/** The animation and its sentence. It subscribes to the current step, so it is the part that redraws as the steps play. */
function StageCard<State>({
  player,
  stage,
  count,
}: {
  player: StoreApi<PlayerState<State>>;
  stage: (state: State, duration: number) => ReactNode;
  count: (state: State) => { value: number; label: string };
}) {
  const step = useStore(player, (s) => s.steps[s.index]);
  const playing = useStore(player, (s) => s.playing);
  const speed = useStore(player, (s) => s.speed);
  // Each move finishes before the next step arrives, at any speed.
  const duration = Math.min(0.65, (BASE_DELAY_MS / speed / 1000) * 0.75);
  const total = count(step.state);

  // The bars and the sentence about them share one card, so the sentence reads as a caption.
  // Kept quiet on purpose: a faint fill and no outline, so the bars stay the focus.
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl bg-surface/50 lg:min-h-0 lg:flex-1">
      <div className="h-96 px-2 pt-6 sm:px-4 lg:h-auto lg:min-h-48 lg:flex-1 lg:pt-3">
        {stage(step.state, duration)}
      </div>
      {/* A fixed height that fits the longest sentence, so the page never jumps between steps. */}
      <div className="flex min-h-26 shrink-0 items-center justify-between gap-6 border-t border-line/60 px-5 py-4 sm:min-h-22 lg:min-h-18 lg:py-3">
        {/* Announced only when stepping by hand: autoplay would flood a screen reader. */}
        <div aria-live={playing ? "off" : "polite"} className="text-base leading-6 sm:text-lg sm:leading-7 lg:text-base lg:leading-6">
          <motion.p
            key={step.note}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: duration * 0.6 }}
          >
            {step.note}
          </motion.p>
        </div>
        <p className="shrink-0 text-right text-sm leading-6 text-muted lg:text-xs lg:leading-5">
          <span className="block font-mono text-lg tabular-nums text-ink lg:text-base">{total.value}</span>
          {total.label}
        </p>
      </div>
    </div>
  );
}

/** The listing, with the line the current step ran highlighted. */
function LiveCode<State>({ player, code }: { player: StoreApi<PlayerState<State>>; code: CodeLine[] }) {
  const active = useStore(player, (s) => s.steps[s.index].line);
  return <CodePanel code={code} active={active} />;
}
