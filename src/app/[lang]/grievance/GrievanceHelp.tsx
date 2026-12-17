"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Dict } from "@/lib/i18n";
import type { Help } from "@/lib/grievance-help";
import { suggestHelp } from "./actions";

/**
 * Shown while a grievance is being written: the member's own open grievance on the same thing, the union's answers to
 * common problems, and related orders, so that a problem already dealt with is not raised again.
 */
export default function GrievanceHelp({ lang, ui, text }: { lang: string; ui: Dict; text: string }) {
  const [help, setHelp] = useState<Help | null>(null);
  const [solved, setSolved] = useState(false);
  const query = text.trim();

  useEffect(() => {
    let live = true;
    // wait for a pause in the typing before asking
    const t = setTimeout(() => {
      suggestHelp(query, lang).then((h) => live && setHelp(h));
    }, 700);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [query, lang]);

  if (!help || !(help.mine.length || help.answers.length || help.orders.length)) return null;
  const h = "text-sm font-bold uppercase tracking-[0.08em] text-muted";
  const link = "font-medium underline decoration-signal underline-offset-4 hover:text-brand";

  if (solved)
    return (
      <p role="status" className="rounded-md border border-signal bg-white px-5 py-4 font-medium lg:col-span-2">
        {ui.gHelpSolvedText}
      </p>
    );

  return (
    <section aria-live="polite" aria-labelledby="g-help" className="space-y-5 rounded-md border border-signal bg-white p-5 sm:p-6 lg:col-span-2">
      <h2 id="g-help" className="text-lg font-semibold">{ui.gHelpTitle}</h2>
      {help.mine.length > 0 && (
        <div>
          <h3 className={h}>{ui.gHelpMine}</h3>
          <ul className="mt-2 space-y-1.5">
            {help.mine.map((g) => (
              <li key={g.ticket}>
                <Link href={`/${lang}/grievance/track`} target="_blank" className={link}>{g.ticket}</Link> · {g.subject} ·{" "}
                <span className="text-muted">{ui[`gStatus_${g.status}` as keyof Dict]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {help.answers.length > 0 && (
        <div>
          <h3 className={h}>{ui.gHelpAnswers}</h3>
          <div className="mt-2 divide-y divide-line">
            {help.answers.map((a) => (
              <details key={a.id} className="py-2">
                <summary className="cursor-pointer font-medium">{a.question}</summary>
                <p className="mt-2 whitespace-pre-line text-muted">{a.answer}</p>
              </details>
            ))}
          </div>
        </div>
      )}
      {help.orders.length > 0 && (
        <div>
          <h3 className={h}>{ui.gHelpOrders}</h3>
          <ul className="mt-2 space-y-1.5">
            {/* a new tab, so what has been typed in the form stays */}
            {help.orders.map((o) => (
              <li key={o.id}>
                <Link href={`/${lang}/orders/${o.id}`} target="_blank" className={link}>{o.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <button type="button" onClick={() => setSolved(true)} className="rounded-full border-2 border-ink px-5 py-2.5 text-sm font-semibold hover:bg-ink hover:text-white">
        {ui.gHelpSolved}
      </button>
    </section>
  );
}
