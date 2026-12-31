"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const never = () => () => {};

/**
 * Every success, warning and error message of the site: a small box at the top of the window that goes away on its
 * own, with a cross to close it sooner. `trigger` is anything that is new each time the message is sent again
 * (the form's state, for one), so that the same words show once more.
 */
export default function Toast({ kind = "err", trigger, children }: { kind?: "ok" | "err"; trigger?: unknown; children: React.ReactNode }) {
  const [closedFor, setClosedFor] = useState<{ trigger: unknown }>();
  // it waits under the pointer or the keyboard, so nothing vanishes while it is being read
  const [held, setHeld] = useState(false);
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  const open = !closedFor || closedFor.trigger !== trigger;

  useEffect(() => {
    if (!open || held) return;
    const t = setTimeout(() => setClosedFor({ trigger }), kind === "err" ? 7000 : 4500);
    return () => clearTimeout(t);
  }, [open, held, trigger, kind]);

  // just under the site's menu bar, wherever it is now (it slides away on scroll); a page without one gets a fixed gap
  const [top, setTop] = useState(72);
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const [bar, menu] = [...document.querySelectorAll<HTMLElement>(".print-chrome.sticky")];
      if (!bar) return setTop(72);
      // the room of the menu bar is kept even while it is slid away, so the message is never up against the edge
      const under = bar.getBoundingClientRect().bottom + (menu?.offsetHeight ?? 0);
      setTop(Math.max(under, menu?.getBoundingClientRect().bottom ?? 0) + 12);
    };
    place();
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    document.addEventListener("transitionend", place);
    return () => {
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
      document.removeEventListener("transitionend", place);
    };
  }, [open, trigger]);

  if (!inBrowser || !open) return null;
  const ok = kind === "ok";
  return createPortal(
    <div className="no-print pointer-events-none fixed end-3 z-[200] flex w-[min(20rem,calc(100vw-1.5rem))] justify-end sm:end-5" style={{ top }}>
      <div
        role={ok ? "status" : "alert"}
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
        className={`toast-in pointer-events-auto flex w-full items-start gap-2.5 rounded-lg border border-s-4 bg-white py-1 pe-1 ps-3 text-sm font-semibold shadow-[0_18px_40px_-14px_rgba(21,22,26,0.45)] ${ok ? "border-green-700 text-green-900" : "border-brand text-brand-deep"}`}
      >
        <span aria-hidden className={`mt-2 grid size-6 shrink-0 place-items-center rounded-full text-sm text-white ${ok ? "bg-green-700" : "bg-brand"}`}>
          {ok ? "✓" : "!"}
        </span>
        <div className="min-w-0 flex-1 py-2 leading-snug [overflow-wrap:anywhere]">{children}</div>
        <button type="button" onClick={() => {
            // the box goes away from under the pointer without a leave event, so it is let go here
            setHeld(false);
            setClosedFor({ trigger });
          }} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-md text-xl text-muted hover:bg-paper hover:text-ink">
          ✕
        </button>
      </div>
    </div>,
    document.body,
  );
}
