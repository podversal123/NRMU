import re
def sub(p, old, new, n=1):
    s = open(p, encoding="utf-8").read()
    assert s.count(old) >= 1, (p, old)
    open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new, n))
def write(p, s):
    import os
    os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, "w", encoding="utf-8", newline="\n").write(s)

write("src/components/SectionCards.tsx", '''import Image from "next/image";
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
''')

p = "src/app/[lang]/officials/page.tsx"
s = open(p, encoding="utf-8").read()
a = s.index('        <ul className="grid'); b = s.index("        </ul>\n      </div>", a) + len("        </ul>\n")
s = s[:a] + '        <SectionCards open={t("officials.open")} cards={cards.map((c) => ({ ...c, href: `/${lang}${c.href}`, badge: `${c.count.toLocaleString(intlLocale(lang))} ${c.unit}` }))} />\n' + s[b:]
s = s.replace('import Image from "next/image";\nimport Link from "next/link";\n', '').replace('import Icon from "@/components/Icon";\n', '').replace('import PageHero from "@/components/PageHero";\n', 'import PageHero from "@/components/PageHero";\nimport SectionCards from "@/components/SectionCards";\n')
write(p, s)

write("src/components/WingPages.tsx", '''import { notFound } from "next/navigation";
import OfficeList from "@/components/OfficeList";
import OfficialsPicker from "@/components/OfficialsPicker";
import PageHero from "@/components/PageHero";
import PdfButton from "@/components/PdfButton";
import PersonCard from "@/components/PersonCard";
import SectionCards from "@/components/SectionCards";
import { PHOTOS } from "@/components/DivisionCards";
import { ActivityList, CommitteeLinks, WingEmpty, WingHeading, WingIntro } from "@/components/WingParts";
import { getCommittee, getPages, getPostsByCategory } from "@/lib/content";
import { intlLocale, type Lang } from "@/lib/i18n";
import { navTitle } from "@/lib/nav";
import { getSettings, getUi, setting } from "@/lib/queries";
import { committeeUnits, type Wing } from "@/lib/wings";

/*
 * The pages of the Women Wing and the Youth Wing, laid out like Office Bearers: a front page of cards, the
 * committee as a list of its units, one page per unit, and the reports on a page of their own.
 */

async function load(lang: Lang, wing: Wing) {
  const s = await getSettings();
  const t = (k: string) => setting(s, k, lang);
  const [ui, title, committeeTitle, reportsTitle, people, posts, pages] = await Promise.all([
    getUi(lang),
    navTitle(lang, `/${wing}`),
    navTitle(lang, `/${wing}#committee`),
    navTitle(lang, `/${wing}#reports`),
    getCommittee(wing),
    getPostsByCategory(setting(s, `config.${wing}.category`, lang), wing === "women" ? 24 : 60),
    // only the Women Wing has committee lists kept as pages of their own
    wing === "women" ? getPages(setting(s, "config.women.page_pattern", lang)) : Promise.resolve([]),
  ]);
  const crumbs = [{ href: `/${lang}`, label: ui.home }, { href: `/${lang}/${wing}`, label: title }];
  return {
    t,
    ui,
    title,
    crumbs,
    people,
    posts,
    pages,
    committeeTitle: committeeTitle || t("wings.committee_title"),
    reportsTitle: reportsTitle || t(wing === "women" ? "women.posts_title" : "wings.reports_title"),
    units: committeeUnits(people, lang, t("wings.central")),
  };
}

const body = "mx-auto max-w-wrap px-5 py-10 sm:px-8 sm:py-14";

export async function WingFront({ lang, wing }: { lang: Lang; wing: Wing }) {
  const d = await load(lang, wing);
  const num = (n: number) => n.toLocaleString(intlLocale(lang));
  return (
    <>
      <PageHero lang={lang} title={d.title} crumbs={[d.crumbs[0], { label: d.title }]} />
      <WingIntro sub={d.t(`${wing}.sub`)} />
      <div className={body}>
        <SectionCards
          open={d.t("officials.open")}
          columns={2}
          cards={[
            {
              href: `/${lang}/${wing}/committee`,
              photo: PHOTOS.headquarter,
              title: d.committeeTitle,
              badge: d.people.length ? `${num(d.people.length)} ${d.t("officials.unit.people")}` : d.pages.length ? `${num(d.pages.length)} ${d.t("women.pages_title")}` : undefined,
            },
            { href: `/${lang}/${wing}/reports`, photo: PHOTOS.bridge, title: d.reportsTitle, badge: d.posts.length ? num(d.posts.length) : undefined },
          ]}
        />
      </div>
    </>
  );
}

export async function WingCommittee({ lang, wing }: { lang: Lang; wing: Wing }) {
  const d = await load(lang, wing);
  const empty = !d.units.length && !d.pages.length;
  return (
    <>
      <PageHero
        action={(d.people.length > 0 || d.pages.length > 0) && <PdfButton scope={{ kind: wing }} lang={lang} label={d.ui.print} error={d.ui.errGeneric} />}
        lang={lang}
        title={d.committeeTitle}
        crumbs={[...d.crumbs, { label: d.committeeTitle }]}
      />
      <div className={`${body} space-y-12`}>
        {d.units.length > 0 && <OfficialsPicker items={d.units.map((u) => ({ href: `/${lang}/${wing}/committee/${u.slug}`, label: u.label, count: u.rows.length }))} />}
        {d.pages.length > 0 && (
          <section>
            <WingHeading title={d.t("women.pages_title")} count={d.pages.length} />
            <CommitteeLinks pages={d.pages} lang={lang} base="women" />
          </section>
        )}
        {empty && <WingEmpty text={d.t("wings.committee_pending")} />}
      </div>
    </>
  );
}

/** One unit's committee: the zonal or divisional members as cards, the branch members as a list under them. */
export async function WingUnit({ lang, wing, unit }: { lang: Lang; wing: Wing; unit: string }) {
  const d = await load(lang, wing);
  const u = d.units.find((x) => x.slug === unit);
  if (!u && unit !== "central") notFound();
  const name = u?.label ?? d.t("wings.central");
  const cards = u?.rows.filter((p) => !p.branchName) ?? [];
  const list = u?.rows.filter((p) => p.branchName) ?? [];
  return (
    <>
      <PageHero
        action={u && <PdfButton scope={{ kind: wing, unit }} lang={lang} label={d.ui.print} error={d.ui.errGeneric} />}
        lang={lang}
        title={name}
        sub={d.committeeTitle}
        crumbs={[...d.crumbs, { href: `/${lang}/${wing}/committee`, label: d.committeeTitle }, { label: name }]}
      />
      <div className={body}>
        {cards.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((p) => (
              <PersonCard key={p.id} p={p} lang={lang} callLabel={d.ui.call} />
            ))}
          </div>
        )}
        {list.length > 0 && (
          <div className={`overflow-hidden rounded-xl border border-line bg-white px-4 shadow-[0_2px_10px_-4px_rgba(111,26,23,0.18)] sm:px-5 ${cards.length ? "mt-4" : ""}`}>
            <OfficeList people={list} lang={lang} callLabel={d.ui.call} columns />
          </div>
        )}
        {!u && <WingEmpty text={d.t("wings.committee_pending")} />}
      </div>
    </>
  );
}

export async function WingReports({ lang, wing }: { lang: Lang; wing: Wing }) {
  const d = await load(lang, wing);
  return (
    <>
      <PageHero
        action={d.posts.length > 0 && <PdfButton scope={{ kind: "reports", wing }} lang={lang} label={d.ui.print} error={d.ui.errGeneric} />}
        lang={lang}
        title={d.reportsTitle}
        crumbs={[...d.crumbs, { label: d.reportsTitle }]}
      />
      <div className={body}>{d.posts.length ? <ActivityList rows={d.posts} lang={lang} /> : <WingEmpty text={d.ui.noItems} />}</div>
    </>
  );
}
''')

write("src/lib/wings.ts", '''import type { CommitteePerson } from "@/lib/content";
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
''')

for wing, W in (("women","Women"),("youth","Youth")):
    base = f"src/app/[lang]/{wing}"
    def simple(comp, path, fn, href):
        write(path, f'''import {{ notFound }} from "next/navigation";
import {{ {comp} }} from "@/components/WingPages";
import {{ isLang }} from "@/lib/i18n";
import {{ navTitle }} from "@/lib/nav";

export async function generateMetadata({{ params }}: {{ params: Promise<{{ lang: string }}> }}) {{
  const {{ lang }} = await params;
  return {{ title: isLang(lang) ? await navTitle(lang, "{href}") : undefined }};
}}

export default async function {fn}({{ params }}: {{ params: Promise<{{ lang: string }}> }}) {{
  const {{ lang }} = await params;
  if (!isLang(lang)) notFound();
  return <{comp} lang={{lang}} wing="{wing}" />;
}}
''')
    simple("WingFront", f"{base}/page.tsx", f"{W}Page", f"/{wing}")
    simple("WingCommittee", f"{base}/committee/page.tsx", f"{W}Committee", f"/{wing}#committee")
    simple("WingReports", f"{base}/reports/page.tsx", f"{W}Reports", f"/{wing}#reports")
    write(f"{base}/committee/[unit]/page.tsx", f'''import {{ notFound }} from "next/navigation";
import {{ Suspense }} from "react";
import PageFallback from "@/components/PageFallback";
import {{ WingUnit }} from "@/components/WingPages";
import {{ getCommittee }} from "@/lib/content";
import {{ isLang, prerenderLocales }} from "@/lib/i18n";
import {{ getSettings, setting }} from "@/lib/queries";
import {{ committeeUnits }} from "@/lib/wings";

type Props = {{ params: Promise<{{ lang: string; unit: string }}> }};

export async function generateStaticParams() {{
  const units = committeeUnits(await getCommittee("{wing}"), "en", "").map((u) => u.slug);
  return prerenderLocales.flatMap((lang) => [...new Set(["central", ...units])].map((unit) => ({{ lang, unit }})));
}}

export async function generateMetadata({{ params }}: Props) {{
  const {{ lang, unit }} = await params;
  if (!isLang(lang)) return {{}};
  const central = setting(await getSettings(), "wings.central", lang);
  return {{ title: committeeUnits(await getCommittee("{wing}"), lang, central).find((u) => u.slug === unit)?.label ?? central }};
}}

export default function {W}Unit({{ params }}: Props) {{
  return (
    <Suspense fallback={{<PageFallback />}}>
      <Content params={{params}} />
    </Suspense>
  );
}}

async function Content({{ params }}: Props) {{
  const {{ lang, unit }} = await params;
  if (!isLang(lang)) notFound();
  return <WingUnit lang={{lang}} wing="{wing}" unit={{unit}} />;
}}
''')

# committee page of the Women Wing: trail and "back" go through the committee page
p = "src/app/[lang]/women/[slug]/page.tsx"
sub(p, 'const [page, section, pages, ui] = await Promise.all([getPage(slug), navTitle(lang, "/women"),', 'const [page, section, committee, pages, ui] = await Promise.all([getPage(slug), navTitle(lang, "/women"), navTitle(lang, "/women#committee"),')
sub(p, '{ href: `/${lang}/women`, label: section }, { label: title }]', '{ href: `/${lang}/women`, label: section }, { href: `/${lang}/women/committee`, label: committee }, { label: title }]')
sub(p, 'back={section}', 'back={committee}')
p = "src/components/WingParts.tsx"
sub(p, '<Link href={`/${lang}/${base}`} className="flex min-h-11', '<Link href={`/${lang}/${base}/committee`} className="flex min-h-11')

p = "src/lib/content.ts"
sub(p, 'd.i18n as "divisionI18n",\n           c.branch_name', 'd.i18n as "divisionI18n", d.slug as "divisionSlug",\n           c.branch_name')
s = open(p, encoding="utf-8").read(); print([l for l in s.splitlines() if "CommitteePerson" in l])

# the menu entries keep their addresses in the database; they open the new pages
p = "src/app/[lang]/layout.tsx"
sub(p, '    href: m.href,\n    label: pick', '    // the wings\' "committee" and "reports" entries each open a page of their own\n    href: m.href.replace(/^\\/(women|youth)#(committee|reports)(-divisions)?$/, "/$1/$2"),\n    label: pick')

p = "src/lib/print-actions.ts"
sub(p, '  | { kind: "all" | "central" | "women" | "youth" }\n', '  | { kind: "all" | "central" }\n  /** a wing\'s whole committee, or one unit of it */\n  | { kind: "women" | "youth"; unit?: string }\n  | { kind: "reports"; wing: "women" | "youth" }\n')
sub(p, 'export type PrintSection = { heading: string; rows: string[][]; table?: boolean; head?: boolean };', 'export type PrintSection = { heading: string; rows: string[][]; table?: boolean; head?: boolean; photos?: (string | null)[] };')
sub(p, 'people.length && sections.push({ heading, rows: rows(people) });', 'people.length && sections.push({ heading, rows: rows(people), photos: people.map((p) => p.photoUrl) });')
sub(p, 'if (scope.kind === "women" || scope.kind === "womenPage") {', 'if ((scope.kind === "women" && !scope.unit) || scope.kind === "womenPage") {')
sub(p, '  if (scope.kind === "womenPage") {\n    // nothing more to add\n  } else', '''  if (scope.kind === "womenPage") {
    // nothing more to add
  } else if (scope.kind === "reports") {
    title = await navTitle(l, `/${scope.wing}#reports`);
    const posts = await getPostsByCategory(setting(s, `config.${scope.wing}.category`, l), scope.wing === "women" ? 24 : 60);
    const day = new Intl.DateTimeFormat(intlLocale(l), { day: "2-digit", month: "short", year: "numeric" });
    if (posts.length)
      sections.push({ heading: title, table: true, rows: posts.map((r) => [day.format(new Date(r.publishedAt.slice(0, 10) + "T00:00:00")), pick(l, r.titleEn, r.titleHi, r.i18n?.title)]) });
  } else''')
sub(p, '''    for (const p of await getCommittee(scope.kind)) {
      const unit''', '''    const people = await getCommittee(scope.kind);
    if (scope.unit) title = `${title}: ${committeeUnits(people, l, t("wings.central")).find((u) => u.slug === scope.unit)?.label ?? ""}`;
    for (const p of people.filter((x) => !scope.unit || (x.divisionSlug ?? "central") === scope.unit)) {
      const unit''')
sub(p, 'getPages, type OfficePerson', 'getPages, getPostsByCategory, type OfficePerson')
sub(p, 'import { isLang, type Lang }', 'import { intlLocale, isLang, type Lang }')
sub(p, 'import { clientKey, tooMany } from "@/lib/rate-limit";\n', 'import { clientKey, tooMany } from "@/lib/rate-limit";\nimport { committeeUnits } from "@/lib/wings";\n')

p = "src/lib/pdf-list.ts"
sub(p, 'const LINE = 30;\n', '''const LINE = 30;
/* a list with photos: photo, name, post, phone */
const PHOTO_COLS = [130, 300, 430, 220];
const PHOTO_W = 108;
const PHOTO_H = 140;

/** A person's photo at a small size, from our own address so that it can be drawn. A photo that fails is left out. */
async function photo(url: string) {
  const img = new Image();
  img.src = url.startsWith("/") ? url : `/_next/image?url=${encodeURIComponent(url)}&w=256&q=75`;
  try {
    await img.decode();
    return img;
  } catch {
    return null;
  }
}
''')
sub(p, '  startPage();\n  for (const section of list.sections) {\n', '''  const urls = [...new Set(list.sections.flatMap((s) => s.photos ?? []).filter((u): u is string => Boolean(u)))];
  const photos = new Map(await Promise.all(urls.map(async (u) => [u, await photo(u)] as const)));

  startPage();
  for (const section of list.sections) {
    const pics = (section.photos ?? []).map((u) => (u ? (photos.get(u) ?? null) : null));
    const withPics = pics.some(Boolean);
''')
sub(p, 'await room(130); //', 'await room(withPics ? 130 + PHOTO_H : 130); //')
sub(p, ': COLS;\n', ': withPics ? PHOTO_COLS : COLS;\n')
sub(p, '      const cells = row.map((text, i) => {', '      const pic = pics[at_row];\n      const cells = (withPics ? ["", ...row] : row).map((text, i) => {')
sub(p, 'const weight = (i: number) => (section.table ? (section.head && at_row === 0 ? 700 : 400) : i === 0 ? 600 : 400);', 'const weight = (i: number) => (section.table ? (section.head && at_row === 0 ? 700 : 400) : i === (withPics ? 1 : 0) ? 600 : 400);')
sub(p, 'const height = Math.max(1, ...cells.map((c) => c.length)) * LINE + 14;', 'const height = Math.max(pic ? PHOTO_H : 0, Math.max(1, ...cells.map((c) => c.length)) * LINE) + 14;')
sub(p, '      await room(height);\n      let at = M;\n', '''      await room(height);
      if (pic) {
        // the whole photo, never cropped: the poster photos carry the person's name under the portrait
        const scale = Math.min(PHOTO_W / pic.naturalWidth, PHOTO_H / pic.naturalHeight);
        const w = pic.naturalWidth * scale;
        ctx.drawImage(pic, rtl ? W - M - w : M, y + 6, w, pic.naturalHeight * scale);
      }
      let at = M;
''')
import os
os.remove("src/components/CommitteeSection.tsx")
