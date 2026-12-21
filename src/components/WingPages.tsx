import { notFound } from "next/navigation";
import OfficeList from "@/components/OfficeList";
import OfficialsPicker from "@/components/OfficialsPicker";
import PageHero from "@/components/PageHero";
import PdfButton from "@/components/PdfButton";
import PersonCard from "@/components/PersonCard";
import CommitteeTables from "@/components/CommitteeTables";
import TileCards from "@/components/TileCards";
import { ActivityList, calmTitle, CommitteeLinks, WingEmpty, WingHeading, WingIntro } from "@/components/WingParts";
import { getCommittee, getPage, getPages, getPostsByCategory, type CommitteePerson } from "@/lib/content";
import { intlLocale, type Lang } from "@/lib/i18n";
import { navTitle } from "@/lib/nav";
import { getSettings, getUi, pick, setting } from "@/lib/queries";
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
  return {
    t,
    ui,
    title,
    crumbs: [{ href: `/${lang}`, label: ui.home }, { href: `/${lang}/${wing}`, label: title }],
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
  const members = d.people.length ? `${num(d.people.length)} ${d.t("officials.unit.people")}` : undefined;
  const lists = d.pages.length ? `${num(d.pages.length)} ${d.t("women.pages_title")}` : undefined;
  const w = wing === "women" ? "W" : "Y";
  return (
    <>
      <PageHero lang={lang} title={d.title} crumbs={[d.crumbs[0], { label: d.title }]} />
      <WingIntro sub={d.t(`${wing}.sub`)} />
      <div className={body}>
        <TileCards
          open={d.t("officials.open")}
          cards={[
            { href: `/${lang}/${wing}/committee`, title: d.committeeTitle, short: `${w}C`, count: members ?? lists },
            { href: `/${lang}/${wing}/reports`, title: d.reportsTitle, short: `${w}R` },
          ]}
        />
      </div>
    </>
  );
}

export async function WingCommittee({ lang, wing }: { lang: Lang; wing: Wing }) {
  const d = await load(lang, wing);
  const all = `/${lang}/${wing}/committee/all`;
  const units = d.units.map((u) => ({ href: `/${lang}/${wing}/committee/${u.slug}`, label: u.label }));
  // the Women Wing's lists are pages of their own: "All" heads that list while it has no members by division
  const pages = d.units.length ? d.pages : [{ slug: "committee/all", titleEn: d.ui.fdAll, titleHi: d.ui.fdAll, i18n: {} }, ...d.pages];
  return (
    <>
      <PageHero
        action={(d.people.length > 0 || d.pages.length > 0) && <PdfButton scope={{ kind: wing }} lang={lang} label={d.ui.print} error={d.ui.errGeneric} />}
        lang={lang}
        title={d.committeeTitle}
        crumbs={[...d.crumbs, { label: d.committeeTitle }]}
      />
      <div className={`${body} space-y-12`}>
        {units.length > 0 && <OfficialsPicker items={[{ href: all, label: d.ui.fdAll }, ...units]} />}
        {d.pages.length > 0 && (
          <section>
            <WingHeading title={d.t("women.pages_title")} />
            <CommitteeLinks pages={pages} lang={lang} base="women" />
          </section>
        )}
        {!d.units.length && !d.pages.length && <WingEmpty text={d.t("wings.committee_pending")} />}
      </div>
    </>
  );
}

/** A unit's members: the zonal or divisional ones as cards, the branch members as a list under them. */
function UnitPeople({ rows, lang, callLabel }: { rows: CommitteePerson[]; lang: Lang; callLabel: string }) {
  const cards = rows.filter((p) => !p.branchName);
  const list = rows.filter((p) => p.branchName);
  return (
    <>
      {cards.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cards.map((p) => (
            <PersonCard key={p.id} p={p} lang={lang} callLabel={callLabel} />
          ))}
        </div>
      )}
      {list.length > 0 && (
        <div className={`overflow-hidden rounded-xl border border-line bg-white px-4 shadow-[0_2px_10px_-4px_rgba(111,26,23,0.18)] sm:px-5 ${cards.length ? "mt-4" : ""}`}>
          <OfficeList people={list} lang={lang} callLabel={callLabel} columns />
        </div>
      )}
    </>
  );
}

/** One unit's committee, or with "all" every unit one after another (and every committee page of the Women Wing). */
export async function WingUnit({ lang, wing, unit }: { lang: Lang; wing: Wing; unit: string }) {
  const d = await load(lang, wing);
  const all = unit === "all";
  const u = d.units.find((x) => x.slug === unit);
  if (!u && !all && unit !== "central") notFound();
  const name = all ? d.ui.fdAll : (u?.label ?? d.t("wings.central"));
  const pages = all ? (await Promise.all(d.pages.map((p) => getPage(p.slug)))).filter((p) => p !== null && p !== undefined) : [];
  return (
    <>
      <PageHero
        action={(u || (all && (d.people.length > 0 || pages.length > 0))) && <PdfButton scope={{ kind: wing, unit: all ? undefined : unit }} lang={lang} label={d.ui.print} error={d.ui.errGeneric} />}
        lang={lang}
        title={name}
        sub={d.committeeTitle}
        crumbs={[...d.crumbs, { href: `/${lang}/${wing}/committee`, label: d.committeeTitle }, { label: name }]}
      />
      <div className={`${body} space-y-12`}>
        {(all ? d.units : u ? [u] : []).map((x) => (
          <section key={x.slug}>
            {all && <WingHeading title={x.label} />}
            <UnitPeople rows={x.rows} lang={lang} callLabel={d.ui.call} />
          </section>
        ))}
        {pages.map((p) => (
          <CommitteeTables key={p.slug} heading={calmTitle(pick(lang, p.titleEn, p.titleHi, p.i18n?.title))} html={pick(lang, p.contentHtml, p.contentHtmlHi, p.i18n?.content)} />
        ))}
        {!u && !pages.length && !(all && d.units.length) && <WingEmpty text={d.t("wings.committee_pending")} />}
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
