import { AnimatePresence, motion } from "motion/react";
import { useId, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router";
import { catalog, type CatalogGroup, type CatalogItem, type PageKind } from "@/algorithms/catalog";
import { preload } from "./pages";
import { Tooltip } from "./tooltip";

const calm = { type: "spring", visualDuration: 0.3, bounce: 0 } as const;
// At least one line tall. A long name wraps onto a second line with room between them.
const row = "relative flex min-h-8 items-center rounded-md px-2.5 py-1.5 text-sm leading-5";

function Item({ item, kind, pillId, onNavigate }: { item: CatalogItem; kind: PageKind; pillId: string; onNavigate?: () => void }) {
  if (!item.slug) {
    return (
      <span className={`${row} justify-between text-muted`}>
        {item.name}
        <span className="rounded-full bg-panel px-1.5 py-px text-[10px] font-medium uppercase tracking-wide">Soon</span>
      </span>
    );
  }
  return (
    <NavLink
      to={`/${item.slug}`}
      onClick={onNavigate}
      // Start loading the page while the pointer is still on its way to the click.
      onPointerEnter={() => preload(kind)}
      onFocus={() => preload(kind)}
      className={`${row} transition-colors hover:bg-panel/60`}
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId={pillId}
              className="absolute inset-0 rounded-md bg-highlight"
              transition={{ type: "spring", visualDuration: 0.35, bounce: 0.1 }}
            />
          )}
          <span className={`relative ${isActive ? "font-medium text-ink" : "text-ink/80"}`}>{item.name}</span>
        </>
      )}
    </NavLink>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <motion.svg
      aria-hidden
      viewBox="0 0 16 16"
      className="size-4 text-muted"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={false}
      animate={{ rotate: open ? 90 : 0 }}
      transition={calm}
    >
      <path d="M6 4l4 4-4 4" />
    </motion.svg>
  );
}

/** One collapsible group. It starts open when it holds the current page. */
function Accordion({ group, pillId, onNavigate }: { group: CatalogGroup; pillId: string; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const holdsCurrentPage = group.items.some((item) => item.slug && pathname === `/${item.slug}`);
  const [open, setOpen] = useState(holdsCurrentPage);
  const [heldCurrentPage, setHeldCurrentPage] = useState(holdsCurrentPage);
  const contentId = useId();

  // The first load redirects to a page after this renders, so open the group once that page arrives.
  if (holdsCurrentPage !== heldCurrentPage) {
    setHeldCurrentPage(holdsCurrentPage);
    if (holdsCurrentPage) setOpen(true);
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((was) => !was)}
        className="flex h-8 w-full items-center justify-between rounded-md px-2.5 text-sm font-medium transition-colors hover:bg-panel/60"
      >
        {group.title}
        <Chevron open={open} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="items"
            id={contentId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={calm}
            className="overflow-hidden"
          >
            <ul className="mb-1 ml-3.5 mt-0.5 space-y-px border-l border-line pl-2">
              {group.items.map((item) => (
                <li key={item.name}>
                  <Item item={item} kind={group.kind} pillId={pillId} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Catalog({ onNavigate }: { onNavigate?: () => void }) {
  const pillId = useId();
  return (
    <nav aria-label="Algorithms" className="space-y-6">
      {catalog.map((section) => (
        <section key={section.title}>
          <h2 className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{section.title}</h2>
          <div className="space-y-0.5">
            {section.groups.map((group) => (
              <Accordion key={group.title} group={group} pillId={pillId} onNavigate={onNavigate} />
            ))}
          </div>
        </section>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <p className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight">
      <img src="/favicon.svg" alt="" className="size-6" />
      Algo Visualizer
    </p>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface lg:flex">
      <div className="flex h-16 shrink-0 items-center px-5">
        <Brand />
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-6 pt-2">
        <Catalog />
      </div>
    </aside>
  );
}

export function MobileMenu() {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const button = "h-10 rounded-lg border border-line bg-surface px-4 text-sm font-medium";

  return (
    <header className="flex items-center justify-between px-4 py-4 sm:px-8 lg:hidden">
      <Brand />
      <Tooltip label="Show all algorithms" side="bottom" align="end">
        <button type="button" className={button} onClick={() => dialog.current?.showModal()}>
          Menu
        </button>
      </Tooltip>
      <dialog
        ref={dialog}
        aria-label="Menu"
        // A click on the dialog element itself, not its contents, is a click on the backdrop.
        onClick={(event) => event.target === event.currentTarget && close()}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-surface text-ink"
      >
        <div className="min-h-full px-3 pb-6">
          <div className="flex h-16 items-center justify-between pl-2">
            <Brand />
            <Tooltip label="Close the menu" side="bottom" align="end">
              <button type="button" className={button} onClick={close}>
                Close
              </button>
            </Tooltip>
          </div>
          <Catalog onNavigate={close} />
        </div>
      </dialog>
    </header>
  );
}
