import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/Icon";

export type SectionCard = { href: string; photo: { src: string; credit: string }; title: string; sub?: string; badge?: string };

/** The cards on a section's front page: a photo, a name, and the page each one opens. */
export default function SectionCards({ cards, open, columns = 3 }: { cards: SectionCard[]; open: string; columns?: 2 | 3 }) {
  return (
    <ul className={`grid grid-cols-1 gap-5 ${columns === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
      {cards.map((c) => (
        <li key={c.href}>
          <Link href={c.href} className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
            {/* the photo credit the licence asks for shows as a tooltip, not on the picture */}
            <div className="relative h-44 bg-brand-deep" title={`Photo: ${c.photo.credit}`}>
              <div className="absolute inset-0 overflow-hidden">
                <Image src={c.photo.src} alt="" fill sizes="(min-width: 768px) 36rem, 100vw" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/0 to-black/0" />
              </div>
              {c.badge && (
                <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-4 border-white bg-signal px-4 py-1 text-sm font-bold text-ink">
                  {c.badge}
                </span>
              )}
            </div>
            <div className="flex flex-1 flex-col px-6 pb-6 pt-10 text-center sm:px-7 sm:pb-7">
              <h2 className="text-xl font-semibold leading-snug">{c.title}</h2>
              {c.sub && <p className="mt-2 text-muted">{c.sub}</p>}
              <span className="mx-auto mt-auto inline-flex min-h-11 items-center gap-2 pt-4 font-medium text-brand">
                {open} <Icon name="arrow" size={18} className="transition group-hover:translate-x-1" />
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
