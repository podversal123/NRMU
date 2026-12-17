import Link from "next/link";

/** Shown (full screen, no sidebar) when an admin page, person, post or record does not exist (any more). */
export default function AdminNotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-white px-6 py-16">
      <div className="flex max-w-xl flex-col items-center text-center">
        <p aria-hidden className="font-display text-8xl font-bold text-brand/20">404</p>
        <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">We could not find that page</h1>
        <p className="mt-3 text-muted">It may have been deleted, or the address may be wrong.<br className="hidden sm:block" /> Please go back and choose it from the list.</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/admin" className="btn-primary px-6 py-3">Go to dashboard</Link>
        </div>
      </div>
    </main>
  );
}
