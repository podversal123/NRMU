/** Shown while an admin page loads: a thin bar sliding across the top and a grey outline of the page. */
const bone = "rounded-lg bg-line/70 motion-safe:animate-pulse";

export default function Loading() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading</span>

      <div aria-hidden className="relative -mx-4 -mt-6 mb-6 h-1 overflow-hidden bg-brand/10 sm:-mx-8 lg:-mt-8">
        <div className="h-full w-1/3 rounded-full bg-brand motion-safe:[animation:orders-bar_1.3s_ease-in-out_infinite]" />
      </div>

      <div aria-hidden>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-3">
            <div className={`${bone} h-9 w-64 sm:w-80`} />
            <div className={`${bone} h-4 w-48`} />
          </div>
          <div className={`${bone} hidden h-12 w-36 sm:block`} />
        </div>

        <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className={`${bone} h-24`} />)}
        </div>

        <div className="mt-6 overflow-hidden rounded-xl border border-line bg-white">
          <div className="border-b border-line p-4"><div className={`${bone} h-12 w-full max-w-md`} /></div>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-4 border-b border-line/60 px-5 py-4 last:border-b-0">
              <div className={`${bone} h-4 w-1/4`} />
              <div className={`${bone} h-4 w-1/3`} />
              <div className={`${bone} ml-auto h-4 w-16`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
