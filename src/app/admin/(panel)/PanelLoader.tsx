import Image from "next/image";

/** Full-screen loader shown while the admin panel signs you in and opens for the first time. */
export default function PanelLoader() {
  return (
    <div role="status" aria-live="polite" className="flex min-h-screen flex-col items-center justify-center bg-coal px-6 text-center">
      <div className="relative h-24 w-24">
        <span aria-hidden className="absolute inset-0 rounded-full border-4 border-white/10" />
        <span aria-hidden className="absolute inset-0 rounded-full border-4 border-transparent border-t-signal motion-safe:animate-spin" />
        <Image src="/logo.jpg" alt="" width={64} height={64} priority className="absolute inset-4 h-16 w-16 rounded-full object-cover" />
      </div>
      <p className="mt-6 font-display text-2xl font-bold text-white">NRMU</p>
      <p className="mt-1 text-sm text-white/70">Opening the admin panel</p>
    </div>
  );
}
