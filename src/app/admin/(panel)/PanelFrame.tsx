"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "../Icon";

/**
 * The frame of the panel: the side menu on a wide screen, and on a phone a top bar with a button that slides the same
 * menu in. The menu closes by itself when a page is chosen, on Escape, or when the dark area is touched.
 */
export default function PanelFrame({ sidebar, children }: { sidebar: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname();
  // remembering where the menu was opened means it closes by itself as soon as the page changes
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  const close = () => setOpenAt(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenAt(null);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-coal px-4 py-2.5 text-light lg:hidden">
        <div className="flex items-center gap-3">
          <Image src="/logo.jpg" alt="" width={36} height={36} className="h-9 w-9 rounded-full ring-2 ring-signal" />
          <div className="leading-tight">
            <p className="font-display text-lg font-bold">NRMU</p>
            <p className="text-xs text-dim">Admin panel</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpenAt(path)}
          aria-expanded={open}
          aria-controls="admin-menu"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-sm font-semibold hover:bg-white/10"
        >
          <Icon name="menu" className="h-5 w-5" /> Menu
        </button>
      </header>

      {open && <button type="button" aria-label="Close the menu" onClick={close} className="fixed inset-0 z-40 cursor-default bg-black/55 lg:hidden" />}

      <aside
        id="admin-menu"
        className={`side-scroll fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-coal text-light transition-[transform,visibility] duration-200 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-auto lg:max-w-none lg:translate-x-0 lg:visible ${open ? "translate-x-0" : "invisible -translate-x-full"}`}
      >
        <button type="button" onClick={close} aria-label="Close the menu" className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-dim hover:bg-white/10 hover:text-white lg:hidden">
          <Icon name="close" />
        </button>
        {sidebar}
      </aside>

      <div className="min-w-0 px-4 py-6 sm:px-8 lg:py-8">{children}</div>
    </div>
  );
}
