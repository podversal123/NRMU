"use client";

import { useState } from "react";
import Icon from "@/components/Icon";

/**
 * Prints an attached PDF or picture. The file is fetched and printed from a hidden frame; a server that does not
 * allow that gets the file opened in a new tab instead, where the browser's own print button works.
 */
export default function PrintFile({ url, label }: { url: string; label: string }) {
  const [busy, setBusy] = useState(false);

  const print = async () => {
    // most phones cannot print a file from a hidden frame: open it, and the phone's own viewer prints it
    if (navigator.pdfViewerEnabled === false) {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const frame = document.createElement("iframe");
      frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
      frame.src = URL.createObjectURL(blob);
      frame.onload = () => {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      };
      document.body.appendChild(frame);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={print} disabled={busy} aria-label={label} title={label} className="absolute end-14 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full border-2 border-brand bg-white text-brand transition-colors hover:bg-brand hover:text-white disabled:opacity-50">
      <Icon name="print" size={16} />
    </button>
  );
}
