import { cloneElement, useId, useState, type ReactElement } from "react";

type Side = "top" | "bottom";
type Align = "start" | "center" | "end";

const sides: Record<Side, string> = { top: "bottom-full mb-2", bottom: "top-full mt-2" };
const alignments: Record<Align, string> = { start: "left-0", center: "left-1/2 -translate-x-1/2", end: "right-0" };

interface Props {
  label: string;
  /** Which side of the control it appears on. Use "bottom" near the top of the page. */
  side?: Side;
  /** Use "start" or "end" near the edges of the screen, so the label stays on screen. */
  align?: Align;
  children: ReactElement<{ "aria-describedby"?: string }>;
}

/** A short label that says what a control does. It shows on hover or keyboard focus. */
export function Tooltip({ label, side = "top", align = "center", children }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      // Only keyboard focus opens it, so a mouse click never leaves it stuck open.
      onFocus={(event) => setOpen(event.target.matches(":focus-visible"))}
      onBlur={() => setOpen(false)}
      onPointerDown={() => setOpen(false)}
      onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
    >
      {cloneElement(children, { "aria-describedby": id })}
      <span
        id={id}
        role="tooltip"
        className={`pointer-events-none absolute z-20 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-bg shadow-sm transition-[opacity,visibility] duration-150 ${sides[side]} ${alignments[align]} ${open ? "visible opacity-100 delay-300" : "invisible opacity-0"}`}
      >
        {label}
      </span>
    </span>
  );
}
