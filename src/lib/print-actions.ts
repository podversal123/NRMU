"use server";

import { getCommittee, getOfficeBearerParts, getPage, getPages, getPostsByCategory, type OfficePerson } from "@/lib/content";
import { tableSections } from "@/lib/html-tables";
import { intlLocale, isLang, type Lang } from "@/lib/i18n";
import { navTitle } from "@/lib/nav";
import { getSettings, pick, setting } from "@/lib/queries";
import { clientKey, tooMany } from "@/lib/rate-limit";
import { committeeUnits } from "@/lib/wings";
import { dobText } from "@/lib/text";

/** Which list: everyone, one part, one division (its committee and branches), or a wing's committee. */
export type PrintScope =
  | { kind: "all" | "central" }
  /** a wing's whole committee, or one unit of it */
  | { kind: "women" | "youth"; unit?: string }
  | { kind: "reports"; wing: "women" | "youth" }
  | { kind: "divisional" | "branch" | "division"; slug?: string }
  /** one committee page of the Women Wing */
  | { kind: "womenPage"; slug: string };

/** Office bearer lists are name, post, phone. A page's own table has its own columns, the first row naming them when `head`. */
export type PrintSection = { heading: string; rows: string[][]; table?: boolean; head?: boolean; photos?: (string | null)[] };
export type PrintList = { org: string; title: string; sections: PrintSection[] };

/** The names on a list, as they are shown on the website. Public information only. */
export async function getPrintList(scope: PrintScope, lang: string): Promise<PrintList | null> {
  if (!isLang(lang) || (await tooMany("print-ip", await clientKey(), 60, 600))) return null;
  const l: Lang = lang;
  const [s, parts] = await Promise.all([getSettings(), getOfficeBearerParts()]);
  const t = (k: string) => setting(s, k, l);
  const rows = (people: OfficePerson[]): PrintSection["rows"] =>
    people.map((p) => [
      pick(l, p.nameEn, p.nameHi, p.i18n?.name),
      [pick(l, p.designationEn, p.designationHi, p.designationI18n?.name), p.placeLabel].filter(Boolean).join(", "),
      [p.phone, p.email, p.dob && `DOB: ${dobText(p.dob)}`].filter(Boolean).join("\n"),
    ]);
  const sections: PrintSection[] = [];
  const add = (heading: string, people: OfficePerson[]) => people.length && sections.push({ heading, rows: rows(people), photos: people.map((p) => p.photoUrl) });
  let title = await navTitle(l, "/officials");

  if ((scope.kind === "women" && !scope.unit) || scope.kind === "womenPage") {
    // the Women Wing's lists are the tables on its committee pages; only those pages can be asked for
    const pages = await getPages(setting(s, "config.women.page_pattern", l));
    const wanted = scope.kind === "womenPage" ? pages.filter((p) => p.slug === scope.slug) : pages;
    if (scope.kind === "womenPage" && !wanted.length) return null;
    for (const item of wanted) {
      const page = await getPage(item.slug);
      if (!page) continue;
      const name = pick(l, page.titleEn, page.titleHi, page.i18n?.title);
      for (const part of tableSections(pick(l, page.contentHtml, page.contentHtmlHi, page.i18n?.content), name))
        sections.push({ ...part, table: true, heading: wanted.length > 1 && part.heading !== name ? `${name}: ${part.heading}` : part.heading });
    }
    title = scope.kind === "womenPage" ? pick(l, wanted[0].titleEn, wanted[0].titleHi, wanted[0].i18n?.title) : await navTitle(l, "/women");
  }

  if (scope.kind === "womenPage") {
    // nothing more to add
  } else if (scope.kind === "reports") {
    title = await navTitle(l, `/${scope.wing}#reports`);
    const posts = await getPostsByCategory(setting(s, `config.${scope.wing}.category`, l), scope.wing === "women" ? 24 : 60);
    const day = new Intl.DateTimeFormat(intlLocale(l), { day: "2-digit", month: "short", year: "numeric" });
    if (posts.length)
      sections.push({ heading: title, table: true, rows: posts.map((r) => [day.format(new Date(r.publishedAt.slice(0, 10) + "T00:00:00")), pick(l, r.titleEn, r.titleHi, r.i18n?.title)]) });
  } else if (scope.kind === "women" || scope.kind === "youth") {
    title = await navTitle(l, `/${scope.kind}`);
    const groups = new Map<string, OfficePerson[]>();
    const people = await getCommittee(scope.kind);
    if (scope.unit) title = `${title}: ${committeeUnits(people, l, t("wings.central")).find((u) => u.slug === scope.unit)?.label ?? ""}`;
    for (const p of people.filter((x) => !scope.unit || (x.divisionSlug ?? "central") === scope.unit)) {
      const unit = [p.divisionId ? pick(l, p.divisionEn, p.divisionHi, p.divisionI18n?.name) : t("wings.central"), p.branchName].filter(Boolean).join(" · ");
      groups.set(unit, [...(groups.get(unit) ?? []), p]);
    }
    for (const [unit, people] of groups) add(unit, people);
  } else {
    const slug = "slug" in scope ? scope.slug : undefined;
    const divisions = parts.divisions.filter((d) => !slug || d.division.slug === slug);
    if (scope.kind === "all" || scope.kind === "central") add(t("officials.card.central"), parts.central);
    if (scope.kind === "central") title = t("officials.card.central");
    if (scope.kind === "divisional" || scope.kind === "branch") title = t(`officials.card.${scope.kind}`);
    for (const d of scope.kind === "central" ? [] : divisions) {
      const name = pick(l, d.division.nameEn, d.division.nameHi, d.division.i18n?.name);
      if (slug) title = scope.kind === "division" ? name : `${title}: ${name}`;
      if (scope.kind !== "branch") add(name, [...d.leaders, ...d.body]);
      if (scope.kind !== "divisional")
        for (const b of d.branches) add(`${name} · ${pick(l, b.branch.nameEn, b.branch.nameHi, b.branch.i18n?.name)}`, b.people);
    }
  }
  return { org: t("org.name"), title, sections };
}
