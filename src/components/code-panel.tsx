import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import type { CodeLine } from "@/engine/types";

const LINE_HEIGHT = 24;
const KEYWORDS = /\b(function|return|const|let|for|while|if|else|break)\b/;

function Highlighted({ text }: { text: string }) {
  if (text.trim().startsWith("//")) return <span className="text-muted">{text}</span>;
  // Splitting on a captured group puts the keywords at the odd positions.
  return text.split(KEYWORDS).map((part, n) =>
    n % 2 === 1 ? <span key={n} className="text-keyword">{part}</span> : part,
  );
}

export function CodePanel({ code, active }: { code: CodeLine[]; active: string }) {
  const activeIndex = code.findIndex((line) => line.id === active);

  const panel = useRef<HTMLPreElement>(null);

  // Long listings scroll inside the panel, so the line that ran is always visible.
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    const top = activeIndex * LINE_HEIGHT;
    const margin = LINE_HEIGHT * 3;
    if (top < el.scrollTop + margin || top > el.scrollTop + el.clientHeight - margin) {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollTo({ top: top - el.clientHeight / 2, behavior: calm ? "auto" : "smooth" });
    }
  }, [activeIndex, code]);

  return (
    <pre
      ref={panel}
      tabIndex={0}
      aria-label="Code"
      // Beside the animation it fills its column and scrolls inside. In one column it takes a share of the screen.
      className="max-h-[min(24rem,70dvh)] min-h-0 overflow-auto rounded-2xl bg-surface/50 py-4 font-mono text-[13px] [font-variant-ligatures:none] lg:max-h-[35dvh] xl:max-h-none xl:text-xs"
    >
      <code className="relative block w-max min-w-full" style={{ lineHeight: `${LINE_HEIGHT}px` }}>
        <motion.span
          aria-hidden
          className="absolute inset-x-2 top-0 rounded-md bg-highlight"
          style={{ height: LINE_HEIGHT }}
          initial={false}
          animate={{ y: activeIndex * LINE_HEIGHT }}
          transition={{ type: "spring", visualDuration: 0.35, bounce: 0.1 }}
        />
        {code.map((line, n) => (
          <span key={n} aria-current={n === activeIndex ? "step" : undefined} className="relative block px-3">
            <span aria-hidden className="mr-3 inline-block w-5 text-right text-muted">
              {n + 1}
            </span>
            {line.text ? <Highlighted text={line.text} /> : " "}
          </span>
        ))}
      </code>
    </pre>
  );
}
