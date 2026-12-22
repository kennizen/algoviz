import { useId, useState, type ReactNode } from "react";

interface Props {
  /** What the icon is for, read out by screen readers. */
  label: string;
  /** Set it when another control, such as an input, also points at the hint. */
  id?: string;
  /** "start" opens to the right of the icon, "end" to the left. Pick the side with room. */
  align?: "start" | "end";
  /**
   * "icon" places the box under the icon. "parent" places it under the nearest positioned parent,
   * which keeps a hint near the left edge of a narrow screen on screen.
   */
  anchor?: "icon" | "parent";
  /**
   * Which way the box opens. Near the bottom of the page use "top": even while hidden the box takes up room,
   * and opening downward there would make the page scroll.
   */
  side?: "top" | "bottom";
  children: ReactNode;
}

/** A small "i" icon that explains something. Opens on hover, focus or tap, and closes on Escape or when focus leaves. */
export function InfoHint({ label, id, align = "start", anchor = "icon", side = "bottom", children }: Props) {
  const fallbackId = useId();
  const hintId = id ?? fallbackId;
  const [open, setOpen] = useState(false);

  return (
    <span
      className={`${anchor === "icon" ? "relative" : ""} inline-flex align-middle`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-describedby={hintId}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(true)}
        onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
        className="-my-0.5 flex size-5 items-center justify-center rounded-full text-muted transition-colors hover:text-ink"
      >
        <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="8" cy="8" r="6.75" />
          <path d="M8 7.25v4" strokeLinecap="round" />
          <circle cx="8" cy="4.75" r="0.5" fill="currentColor" stroke="none" />
        </svg>
      </button>
      <span
        id={hintId}
        role="tooltip"
        className={`pointer-events-none absolute ${side === "top" ? "bottom-full mb-1" : "top-full mt-1"} z-20 w-max max-w-xs rounded-xl border border-line bg-surface px-3 py-2 text-left text-sm font-normal text-ink shadow-sm transition-[opacity,visibility] duration-200 ${align === "end" ? "right-0" : "left-0"} ${open ? "visible opacity-100" : "invisible opacity-0"}`}
      >
        {children}
      </span>
    </span>
  );
}
