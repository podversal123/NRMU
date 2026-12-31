import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { Notice, PageTitle } from "../../../ui";
import DeleteIcon from "../../DeleteIcon";
import { Section, UnitList, withList, type Person } from "../../PeopleUi";
import { deletePost } from "../../posts/actions";
import { deleteMember, showMember } from "../actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;

const WINGS = { women: "Women Wing", youth: "Youth NRMU" } as const;
type WingKey = keyof typeof WINGS;

export default async function WingAdmin({ params, searchParams }: { params: Promise<{ wing: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin(["super_admin", "editor"]);
  const { wing } = await params;
  if (!(wing in WINGS)) notFound();
  const key = wing as WingKey;
  const sp = await searchParams;
  const tab = sp.tab === "reports" ? "reports" : "committee";
  const db = getDb();

  const [members, divisions, [setting]] = await Promise.all([
    db.select().from(schema.committeeMembers).where(eq(schema.committeeMembers.wing, key)).orderBy(asc(schema.committeeMembers.sort), asc(schema.committeeMembers.id)),
    db.select().from(schema.divisions).orderBy(asc(schema.divisions.sort)),
    db.select().from(schema.siteSettings).where(eq(schema.siteSettings.key, `config.${key}.category`)).limit(1),
  ]);
  const slug = setting?.valueEn || (key === "women" ? "women-wing" : "youth-nrmu");
  const [cat] = await db.select({ id: schema.categories.id }).from(schema.categories).where(eq(schema.categories.slug, slug)).limit(1);
  // the wing's reports: news posts in its category (and the ones under it), drafts included
  const reports = cat
    ? await db.execute(sql`
        select p.id, p.title_en as title, p.published_at::text as date, p.status, p.thumb_url as thumb,
               (select count(*)::int from post_files pf where pf.post_id = p.id) as files
        from posts p
        where exists (select 1 from post_categories pc where pc.post_id = p.id and pc.category_id in (
          with recursive tree as (select id from categories where id = ${cat.id} union all select c.id from categories c join tree t on c.parent_id = t.id) select id from tree))
        order by p.published_at desc, p.id desc`).then((r) => r.rows as { id: number; title: string; date: string; status: string; thumb: string | null; files: number }[])
    : [];

  const base = `/admin/wings/${key}`;
  // the committee as the website lists it: central first, then each division
  const unitOf = (m: (typeof members)[number]) => (m.divisionId ? String(m.divisionId) : "central");
  const unit = sp.unit && (sp.unit === "central" || divisions.some((d) => String(d.id) === sp.unit)) ? sp.unit : "central";
  const count = (u: string) => members.filter((m) => unitOf(m) === u).length;
  const inUnit = members
    .filter((m) => unitOf(m) === unit)
    .sort((a, b) => Number(!!a.branchName) - Number(!!b.branchName))
    .map<Person>((m) => ({ id: m.id, name: m.nameEn, designation: m.designationEn, place: m.branchName, phone: m.phone, email: m.email, dob: m.dob, photo: m.photoUrl, active: m.active }));
  const unitName = unit === "central" ? "Central committee" : divisions.find((d) => String(d.id) === unit)?.nameEn ?? "";
  const back = `${base}?tab=committee&unit=${unit}`;
  const reportsBack = `${base}?tab=reports`;
  const big = (active: boolean) => `flex flex-1 items-center justify-between gap-3 rounded-xl border-2 px-6 py-5 text-left transition-colors ${active ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand"}`;

  return (
    <>
      <PageTitle title={WINGS[key]} />
      {sp.saved && <Notice>Saved. The public website is updated.</Notice>}
      {sp.deleted && <Notice>Deleted.</Notice>}

      <nav aria-label="Sections" className="mb-8 flex flex-col gap-3 sm:flex-row">
        <Link href={`${base}?tab=committee`} aria-current={tab === "committee" ? "page" : undefined} className={big(tab === "committee")}>
          <span className="text-xl font-bold">Committee</span>
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${tab === "committee" ? "bg-white/20" : "bg-paper text-muted"}`}>{members.length} people</span>
        </Link>
        <Link href={`${base}?tab=reports`} aria-current={tab === "reports" ? "page" : undefined} className={big(tab === "reports")}>
          <span className="text-xl font-bold">Reports</span>
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${tab === "reports" ? "bg-white/20" : "bg-paper text-muted"}`}>{reports.length} reports</span>
        </Link>
      </nav>

      {tab === "committee" && (
        <div className={withList}>
          <UnitList
            central={{ href: `${base}?tab=committee&unit=central`, label: "Central committee", count: count("central"), active: unit === "central" }}
            divisions={divisions.map((d) => ({ href: `${base}?tab=committee&unit=${d.id}`, label: d.nameEn, count: count(String(d.id)), active: unit === String(d.id) }))}
          />
          <div className="min-w-0">
            <Section
              title={unitName}
              people={inUnit}
              addHref={`${base}/member/new?${unit === "central" ? "" : `division=${unit}&`}back=${encodeURIComponent(back)}`}
              back={back}
              editBase={`${base}/member`}
              deleteAction={deleteMember}
              showAction={showMember}
            />
          </div>
        </div>
      )}

      {tab === "reports" && (
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b-2 border-brand pb-2">
            <h2 className="text-xl font-bold">Reports</h2>
            <Link href={`${base}/report/new?back=${encodeURIComponent(reportsBack)}`} className="btn-primary px-5 py-2.5 text-sm">+ Add report</Link>
          </div>
          {reports.length ? (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {reports.map((r) => (
                <article key={r.id} className={`flex min-w-0 flex-col rounded-xl border border-line bg-white shadow-[0_2px_10px_-4px_rgba(111,26,23,0.18)] ${r.status === "published" ? "" : "opacity-60"}`}>
                  <div className="flex-1 p-4 sm:p-5">
                    <p className="text-sm font-semibold text-brand">{r.date}</p>
                    <h3 className="mt-1 text-[1.05rem] font-semibold leading-snug [overflow-wrap:anywhere]">{r.title}</h3>
                    <p className="mt-2 text-sm text-muted">
                      {r.files ? `${r.files} ${r.files === 1 ? "file" : "files"} attached` : "No files"}
                      {r.status !== "published" && " · Hidden on website"}
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-2.5 sm:px-5">
                    <Link href={`${base}/report/${r.id}?back=${encodeURIComponent(reportsBack)}`} aria-label={`Edit ${r.title}`} className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink hover:bg-ink hover:text-white">
                      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                      Edit
                    </Link>
                    <DeleteIcon id={r.id} name={r.title} back={reportsBack} action={deletePost} />
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-line bg-white px-4 py-8 text-center text-muted">No reports yet.</p>
          )}
        </section>
      )}
    </>
  );
}
