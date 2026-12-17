"use client";

import { useState, useSyncExternalStore } from "react";

type Person = { name: string; mobile: string | null };

const base = "inline-flex min-h-11 items-center rounded-full border-2 px-4 text-sm font-semibold";

/** The site's address as the browser knows it. Empty while the page is built on the server, where there is no `window`. */
const noSubscribe = () => () => {};
const useOrigin = () => useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");

/** What everybody reads in WhatsApp: the meeting, the time, what to do, and the one link. */
const invitation = (lang: string, title: string, when: string, link: string) =>
  lang === "hi"
    ? `${title}\n${when}\n\nयह लिंक खोलें, अपना मोबाइल नंबर डालें और बताएं कि आप आएंगे या नहीं। बैठक शुरू होने से 15 मिनट पहले "वीडियो कॉल में जुड़ें" बटन दिखेगा।\n${link}`
    : `${title}\n${when}\n\nOpen this link, enter your mobile number, and tell us if you will attend. The "Join the video call" button appears 15 minutes before the meeting starts.\n${link}`;

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Older browsers and plain-http pages: fall back to a hidden text box.
    const box = document.createElement("textarea");
    box.value = text;
    box.style.position = "fixed";
    box.style.opacity = "0";
    document.body.appendChild(box);
    box.select();
    document.execCommand("copy");
    box.remove();
  }
}

/** WhatsApp wants the number with its country code and nothing else. Indian 10-digit numbers get 91. */
const whatsappNumber = (mobile: string) => {
  const d = mobile.replace(/\D/g, "");
  if (mobile.trim().startsWith("+")) return d; // already has its country code (anywhere in the world)
  return d.length === 10 ? `91${d}` : d.length === 11 && d.startsWith("0") ? `91${d.slice(1)}` : d;
};

/**
 * The one link for the whole meeting, with its two buttons: copy it, or send it to everybody on WhatsApp.
 * WhatsApp opens one person's chat per press (the message is already written), so the list below shows who is
 * done and who is next.
 */
export function InvitePanel({ meetingId, shareToken, lang, title, when, people }: { meetingId: number; shareToken: string; lang: string; title: string; when: string; people: Person[] }) {
  const origin = useOrigin();
  const link = origin ? `${origin}/${lang}/meet/${shareToken}` : "";
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const storeKey = `wa-sent-${meetingId}`;
  // who has been sent the message is remembered for this browser tab, so a reload does not start the count again
  // (nothing on screen depends on it until the WhatsApp panel is opened, which only happens on the client)
  const [sent, setSent] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = JSON.parse(sessionStorage.getItem(storeKey) ?? "[]");
      return Array.isArray(saved) ? saved.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  });

  // one chat per phone number, even when the same person is in the list twice
  const reachable = [...new Map(people.flatMap((p) => (p.mobile ? [[whatsappNumber(p.mobile), p] as const] : []))).entries()].map(([number, p]) => ({ number, name: p.name }));
  const noMobile = people.filter((p) => !p.mobile).length;
  const left = reachable.filter((r) => !sent.includes(r.number));
  const next = left[0];

  const mark = (list: string[]) => {
    setSent(list);
    try {
      sessionStorage.setItem(storeKey, JSON.stringify(list));
    } catch {
      /* private mode: the count just starts again */
    }
  };

  return (
    <div className="border-2 border-ink bg-white p-5 sm:p-6">
      <h3 className="font-display text-xl font-bold">Send the meeting link</h3>
      <p className="mt-1 text-sm text-muted">One link for everybody. Each person types their own mobile number to come in. Anyone who is not in the list below, or who is removed from it, cannot get in.</p>
      <input readOnly value={link} aria-label="Meeting link" onFocus={(e) => e.currentTarget.select()} className="mt-4 w-full rounded-lg border-2 border-line bg-paper px-3.5 py-2.5 text-base" />
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={!link || reachable.length === 0}
          onClick={() => setOpen(true)}
          className="btn-primary min-h-12 px-6 disabled:opacity-50"
        >
          Send to everyone on WhatsApp
        </button>
        <button
          type="button"
          disabled={!link}
          onClick={async () => {
            await copy(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }}
          className={`${base} border-line hover:border-ink`}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      {noMobile > 0 && (
        <p role="status" className="mt-3 text-sm font-semibold text-brand-deep">
          {noMobile} {noMobile === 1 ? "person has" : "people have"} no mobile number, so they cannot get the link or come in. Remove them or add their number.
        </p>
      )}

      {open && link && (
        <div className="mt-5 border-t border-line pt-5">
          <p className="font-semibold">{sent.length >= reachable.length ? "Everybody has been sent the link." : `${Math.min(sent.length, reachable.length)} of ${reachable.length} sent`}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {next ? (
              <button
                type="button"
                onClick={() => {
                  window.open(`https://wa.me/${next.number}?text=${encodeURIComponent(invitation(lang, title, when, link))}`, "_blank", "noopener,noreferrer");
                  mark([...sent, next.number]);
                }}
                className="btn-primary min-h-12 px-6"
              >
                Open WhatsApp for {next.name} ({sent.length + 1} of {reachable.length})
              </button>
            ) : (
              <button type="button" onClick={() => mark([])} className={`${base} border-line hover:border-ink`}>Start again</button>
            )}
            <button type="button" onClick={() => setOpen(false)} className={`${base} border-line hover:border-ink`}>Close</button>
          </div>
          <p className="mt-3 text-sm text-muted">In each WhatsApp chat the message is ready: just press Send, then come back here for the next person.</p>
        </div>
      )}
    </div>
  );
}

/** Copies any text (for example the Google Meet link). */
export function CopyText({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await copy(text);
        setDone(true);
        setTimeout(() => setDone(false), 1800);
      }}
      className={`${base} border-line hover:border-ink`}
    >
      {done ? "Copied" : "Copy Meet link"}
    </button>
  );
}
