import type { CommitteePerson } from "@/lib/content";
import type { Lang } from "@/lib/i18n";
import { pick } from "@/lib/queries";

export type Wing = "women" | "youth";

/** A wing's committee split into its units, in the order the list comes: central first, then each division. */
export function committeeUnits(people: CommitteePerson[], lang: Lang, centralLabel: string) {
  const units: { slug: string; label: string; rows: CommitteePerson[] }[] = [];
  for (const p of people) {
    const slug = p.divisionSlug ?? "central";
    let u = units.find((x) => x.slug === slug);
    if (!u) units.push((u = { slug, label: p.divisionId ? pick(lang, p.divisionEn, p.divisionHi, p.divisionI18n?.name) : centralLabel, rows: [] }));
    u.rows.push(p);
  }
  return units;
}
