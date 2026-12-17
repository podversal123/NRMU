"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Opens every new page at its top, at once. Left to itself the scroll stays where it was on the old page for a moment,
 * which on a shorter page is the footer, and then slides up. Back and forward keep their remembered place, and a link
 * to a section (with a #) goes to that section.
 */
export default function ScrollTop() {
  const path = usePathname();
  const last = useRef(path);
  const travelling = useRef(false); // the address changed through back or forward

  useEffect(() => {
    const pop = () => (travelling.current = window.location.pathname !== last.current);
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);

  useLayoutEffect(() => {
    if (last.current === path) return;
    last.current = path;
    if (!travelling.current && !window.location.hash) window.scrollTo({ top: 0, behavior: "instant" });
    travelling.current = false;
  }, [path]);

  return null;
}
