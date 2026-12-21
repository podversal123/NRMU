import Link from "next/link";
import Icon from "@/components/Icon";

export type TileCard = { href: string; title: string; short: string; count?: string };

/* brushed metal in the union's maroon: bands of light and shade across it, over fine hairlines */
const METAL =
  "repeating-linear-gradient(90deg, rgba(255,255,255,0.045) 0 1px, rgba(0,0,0,0.05) 1px 2px, transparent 2px 4px), linear-gradient(115deg, #3d0c09 0%, #8b211c 22%, #b9534b 34%, #7d1d18 48%, #5c1411 66%, #9c332c 80%, #4a100d 100%)";

/** Wide metallic cards in the look of the meeting cards: the short name large and faint behind, the name at the foot. */
export default function TileCards({ cards, open }: { cards: TileCard[]; open: string }) {
  return (
    <ul className="grid grid-cols-1 gap-5 md:grid-cols-2">
      {cards.map((c) => (
        <li key={c.href}>
          <Link href={c.href} style={{ background: METAL }} className="group relative block h-72 overflow-hidden rounded-2xl border border-[#d9a59b]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),inset_0_-2px_6px_rgba(0,0,0,0.35),0_14px_28px_-12px_rgba(61,12,9,0.6)] transition hover:-translate-y-1 sm:h-80">
            <span aria-hidden className="absolute -right-6 top-6 select-none bg-gradient-to-b from-white/30 to-white/[0.04] bg-clip-text text-[11rem] font-black leading-none text-transparent">
              {c.short}
            </span>
            {/* a streak of light that crosses the card when the pointer is on it */}
            <span aria-hidden className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent transition-all duration-700 group-hover:left-[120%] motion-reduce:hidden" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 via-black/20 to-transparent px-8 pb-7 pt-20">
              <span className="block text-3xl font-bold leading-tight text-white">{c.title}</span>
              <span className="mt-2 block italic text-white/80">{c.count ?? "\u00a0"}</span>
              <span className="mt-4 inline-flex items-center gap-2 text-lg font-semibold text-signal">
                {open} <Icon name="arrow" size={20} className="transition group-hover:translate-x-1" />
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
