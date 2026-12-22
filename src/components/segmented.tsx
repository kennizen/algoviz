import { motion } from "motion/react";
import { useId } from "react";

interface Props<Value extends string | number> {
  legend: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
  /** Set by a Tooltip around it. */
  "aria-describedby"?: string;
}

/** A row of choices with a highlight that slides to the chosen one. */
export function Segmented<Value extends string | number>({ legend, options, value, onChange, ...rest }: Props<Value>) {
  const id = useId();
  return (
    <fieldset aria-describedby={rest["aria-describedby"]} className="flex w-fit rounded-xl bg-panel p-1">
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <label
            key={option.value}
            // Stops a mouse click from taking focus, so the arrow keys keep driving the player.
            onMouseDown={(event) => event.preventDefault()}
            className={`relative flex h-9 min-w-11 cursor-pointer items-center justify-center rounded-lg px-3 text-sm font-medium has-focus-visible:outline-2 ${on ? "" : "text-muted hover:text-ink"}`}
          >
            <input
              type="radio"
              name={id}
              className="sr-only"
              checked={on}
              onChange={() => onChange(option.value)}
            />
            {on && (
              <motion.span
                layoutId={id}
                className="absolute inset-0 rounded-lg bg-surface shadow-sm"
                transition={{ type: "spring", visualDuration: 0.4, bounce: 0.12 }}
              />
            )}
            <span className="relative">{option.label}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
