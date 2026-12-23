import { memo, type ReactNode } from "react";

interface Props<Input> {
  input: (run: (next: Input) => void, now: { current: Input; operation: string }) => ReactNode;
  run: (next: Input) => void;
  current: Input;
  operation: string;
}

/**
 * The form under the animation. Memoised, so it redraws only when its props change,
 * not on every step of playback.
 */
export const InputSlot = memo(function InputSlot<Input>({ input, run, current, operation }: Props<Input>) {
  return input(run, { current, operation });
}) as <Input>(props: Props<Input>) => ReactNode;
