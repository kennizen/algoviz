import { memo, type ReactNode } from "react";

/**
 * The form under the animation. Memoised, so it redraws only when its input or run changes,
 * not on every step of playback.
 */
export const InputSlot = memo(function InputSlot<Input>({
  input,
  run,
}: {
  input: (run: (next: Input) => void) => ReactNode;
  run: (next: Input) => void;
}) {
  return input(run);
}) as <Input>(props: { input: (run: (next: Input) => void) => ReactNode; run: (next: Input) => void }) => ReactNode;
