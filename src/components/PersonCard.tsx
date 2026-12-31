import Image from "next/image";
import type { I18n, Lang } from "@/lib/i18n";
import { pick } from "@/lib/queries";
import FlipCard from "./FlipCard";
import { dobText, phonesOf } from "@/lib/text";
import EmailLink from "./EmailLink";

export type Person = {
  nameEn: string;
  nameHi: string | null;
  designationEn: string | null;
  designationHi: string | null;
  i18n?: I18n | null;
  designationI18n?: I18n | null;
  placeLabel?: string | null;
  addressEn: string | null;
  phone: string | null;
  email?: string | null;
  dob?: string | null;
  photoUrl: string | null;
  divisionEn?: string | null;
  divisionHi?: string | null;
  divisionI18n?: I18n | null;
  branchEn?: string | null;
  branchHi?: string | null;
  branchI18n?: I18n | null;
};

/** "Division · Branch" of a person, as far as they are known. */
export const unitOf = (p: Person, lang: Lang) =>
  [pick(lang, p.divisionEn ?? null, p.divisionHi ?? null, p.divisionI18n?.name), pick(lang, p.branchEn ?? null, p.branchHi ?? null, p.branchI18n?.name)].filter(Boolean).join(" · ");

const initialsOf = (name: string) =>
  name
    .replace(/^(Sh|Shri|Smt|Dr|Com)\.?\s+/i, "")
    .split(/[ .,]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export default function PersonCard({ p, lang, callLabel }: { p: Person; lang: Lang; callLabel: string }) {
  const unit = unitOf(p, lang);
  const body = (
    <>
      {p.photoUrl ? (
        // the whole photo, never cropped: the poster photos carry the person's name under the portrait
        <Image src={p.photoUrl} alt={p.nameEn} width={220} height={300} sizes="112px" className="h-auto w-24 shrink-0 self-start rounded-md border border-line bg-white object-contain sm:w-28" />
      ) : (
        <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[#f7efdc] font-display text-xl font-semibold text-brand ring-2 ring-signal">
          {initialsOf(p.nameEn)}
        </div>
      )}
      <div className="min-w-0 break-words">
        <h3 className="text-[1.05rem] font-semibold leading-snug">{pick(lang, p.nameEn, p.nameHi, p.i18n?.name)}</h3>
        <p className="text-sm font-semibold text-brand">
          {pick(lang, p.designationEn, p.designationHi, p.designationI18n?.name)}
          {p.placeLabel ? ` · ${p.placeLabel}` : ""}
        </p>
        {unit && <p className="text-sm text-muted">{unit}</p>}
        {p.dob && <p className="text-sm text-muted">DOB: {dobText(p.dob)}</p>}
        {p.addressEn && <p className="mt-2 text-sm leading-relaxed text-muted">{p.addressEn}</p>}
        {p.phone && (
          <div className="-mb-2 mt-1 flex flex-wrap gap-x-4">
            {phonesOf(p.phone).map((n) => (
              <a key={n} href={`tel:${n.replace(/\s/g, "")}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-ink hover:text-brand" aria-label={`${callLabel} ${n}`}>
                ☎ {n}
              </a>
            ))}
          </div>
        )}
        {p.email && <EmailLink email={p.email} className={p.phone ? "-mb-2" : "-mb-2 mt-1"} />}
      </div>
    </>
  );
  // one look everywhere a person is shown: the rounded card that turns over on hover
  return (
    <article className="min-w-0">
      <FlipCard className="flex gap-4 p-4 sm:p-5">{body}</FlipCard>
    </article>
  );
}
