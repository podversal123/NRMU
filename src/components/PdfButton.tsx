"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import { listToPdf } from "@/lib/pdf-list";
import { getPrintList, type PrintScope } from "@/lib/print-actions";

/** "Print": downloads the list of this page as a PDF with the NRMU watermark. */
export default function PdfButton({ scope, lang, label, error }: { scope: PrintScope; lang: string; label: string; error: string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const download = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const list = await getPrintList(scope, lang);
      if (!list) throw new Error("list");
      const url = URL.createObjectURL(await listToPdf(list, document.documentElement.dir === "rtl"));
      const a = document.createElement("a");
      a.href = url;
      a.download = `NRMU ${list.title}.pdf`.replace(/[\\/:*?"<>|]+/g, " ");
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };

  return (
    <div className="no-print flex items-center gap-3">
      {failed && <span role="alert" className="text-sm font-medium text-brand">{error}</span>}
      <button type="button" onClick={download} disabled={busy} aria-busy={busy} className="group inline-flex min-h-11 items-center gap-2.5 rounded-full border border-brand/30 bg-white py-1 pe-5 ps-1.5 font-semibold text-brand shadow-sm transition hover:-translate-y-0.5 hover:border-brand hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:translate-y-0 disabled:cursor-wait">
        <span aria-hidden className="grid size-8 place-items-center rounded-full bg-brand text-white transition group-hover:bg-brand-deep">
          {busy ? <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Icon name="print" size={16} />}
        </span>
        {label}
      </button>
    </div>
  );
}
