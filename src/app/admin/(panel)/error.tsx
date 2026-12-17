"use client";

import Link from "next/link";

type Props = {
  error: Error & { digest?: string };
  retry?: () => void;
  unstable_retry?: () => void;
  reset?: () => void;
};

/** Shown inside the panel when a page fails to load or a save goes wrong. The sidebar stays usable. */
export default function PanelError({ error, retry, unstable_retry, reset }: Props) {
  const again = retry ?? unstable_retry ?? reset;
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-2 py-16 text-center">
      <div aria-hidden className="grid h-20 w-20 place-items-center rounded-full bg-brand/10 text-brand">
        <svg viewBox="0 0 24 24" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3.5 2.8 19.5h18.4L12 3.5Z" />
          <path d="M12 10v4.5" />
          <path d="M12 17.4v.1" />
        </svg>
      </div>
      <h1 className="mt-6 font-display text-3xl font-bold">Something went wrong</h1>
      <p className="mt-3 text-muted">This page could not be shown. Nothing you saved earlier is lost. Please try again, and if it keeps happening, tell the person who looks after the website.</p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        {again && <button type="button" onClick={() => again()} className="btn-primary px-6 py-3">Try again</button>}
        <Link href="/admin" className="rounded-lg border border-line px-6 py-3 font-semibold hover:border-brand hover:text-brand">Go to dashboard</Link>
      </div>
      {error.digest && <p className="mt-8 text-sm text-muted">Error code: <span className="font-mono">{error.digest}</span></p>}
    </div>
  );
}
