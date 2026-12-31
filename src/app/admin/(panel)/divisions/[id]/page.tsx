import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { Notice, PageTitle } from "../../../ui";
import DeleteIcon from "../../DeleteIcon";
import { backCls } from "../../PeopleUi";
import { deleteBranch } from "../actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Branches" };

export default async function DivisionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin(["super_admin", "editor"]);
  const { id } = await params;
  const sp = await searchParams;
  if (!/^\d+$/.test(id)) notFound();
  const db = getDb();
  const [d] = await db.select().from(schema.divisions).where(eq(schema.divisions.id, Number(id))).limit(1);
  if (!d) notFound();
  const branches = await db
    .select({ id: schema.branches.id, nameEn: schema.branches.nameEn, nameHi: schema.branches.nameHi, people: sql<number>`(select count(*)::int from office_bearers o where o.branch_id = branches.id)` })
    .from(schema.branches)
    .where(eq(schema.branches.divisionId, d.id))
    .orderBy(asc(schema.branches.sort), asc(schema.branches.id));
  const back = `/admin/divisions/${d.id}`;

  return (
    <>
      <Link href="/admin/divisions" className={`mb-5 ${backCls}`}><span aria-hidden="true" className="text-xl leading-none">←</span> All divisions</Link>
      <PageTitle title={d.nameEn} sub={d.nameHi ?? undefined} action={<Link href={`/admin/divisions/${d.id}/edit`} className="inline-flex h-11 items-center rounded-full border-2 border-ink px-5 text-sm font-semibold hover:bg-ink hover:text-white">Edit division name</Link>} />
      {sp.saved && <Notice>Saved. The public website is updated.</Notice>}
      {sp.deleted && <Notice>Deleted.</Notice>}
      {sp.error && <Notice kind="err">This branch still has people. Remove them first from Office bearers.</Notice>}

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b-2 border-brand pb-2">
        <h2 className="text-xl font-bold">Branches ({branches.length})</h2>
        <Link href={`/admin/divisions/${d.id}/branch/new`} className="btn-primary px-5 py-2.5 text-sm">+ Add branch</Link>
      </div>
      {branches.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {branches.map((b) => (
            <article key={b.id} className="flex min-w-0 flex-col rounded-xl border border-line bg-white shadow-[0_2px_10px_-4px_rgba(111,26,23,0.18)]">
              {/* the whole upper part opens the branch's people, where each one can be edited */}
              <Link href={`/admin/officials?unit=${d.id}&branch=${b.id}&from=divisions`} className="group flex-1 rounded-t-xl p-5 transition-colors hover:bg-paper">
                <h3 className="text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{b.nameEn}</h3>
                {b.nameHi && <p className="text-sm text-muted">{b.nameHi}</p>}
                <p className="mt-2 text-sm font-semibold text-brand">{b.people} people</p>
                <span className="mt-3 block text-sm font-semibold group-hover:text-brand">Open people ›</span>
              </Link>
              <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-2.5">
                <Link href={`/admin/divisions/${d.id}/branch/${b.id}`} aria-label={`Edit ${b.nameEn}`} className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink hover:bg-ink hover:text-white">
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                  Edit
                </Link>
                <DeleteIcon id={b.id} name={b.nameEn} back={back} action={deleteBranch} />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-line bg-white px-4 py-8 text-center text-muted">No branches yet.</p>
      )}
    </>
  );
}
