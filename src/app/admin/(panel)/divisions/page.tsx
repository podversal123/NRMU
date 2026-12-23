import Link from "next/link";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { Notice, PageTitle } from "../../ui";
import DeleteIcon from "../DeleteIcon";
import { deleteDivision } from "./actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Divisions & branches" };

export default async function DivisionsAdmin({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin(["super_admin", "editor"]);
  const sp = await searchParams;
  const res = (await getDb().execute(sql`
    select d.id, d.name_en, d.name_hi, d.active,
           (select count(*)::int from branches b where b.division_id = d.id) branches,
           (select count(*)::int from office_bearers o where o.division_id = d.id) people
    from divisions d order by d.sort, d.id`)) as unknown as { rows?: Record<string, unknown>[] } & Record<string, unknown>[];
  const rows = (res.rows ?? res) as { id: number; name_en: string; name_hi: string | null; active: boolean; branches: number; people: number }[];

  return (
    <>
      <PageTitle title="Divisions & branches" action={<Link href="/admin/divisions/new" className="btn-primary px-5 py-2.5 text-sm">+ Add division</Link>} />
      {sp.saved && <Notice>Saved. The public website is updated.</Notice>}
      {sp.deleted && <Notice>Deleted.</Notice>}
      {sp.error && <Notice kind="err">This division still has branches or people. Remove them first.</Notice>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((r) => (
          <article key={r.id} className={`flex min-w-0 flex-col rounded-xl border border-line bg-white shadow-[0_2px_10px_-4px_rgba(111,26,23,0.18)] ${r.active ? "" : "opacity-60"}`}>
            <Link href={`/admin/divisions/${r.id}`} className="group flex-1 p-5">
              <h3 className="text-xl font-semibold leading-snug group-hover:text-brand [overflow-wrap:anywhere]">{r.name_en}</h3>
              {r.name_hi && <p className="text-sm text-muted">{r.name_hi}</p>}
              <p className="mt-3 text-sm font-semibold text-brand">{r.branches} {r.branches === 1 ? "branch" : "branches"} · {r.people} people</p>
              {!r.active && <p className="mt-1 text-xs font-bold uppercase text-muted">Hidden on website</p>}
              <p className="mt-3 text-sm font-semibold text-ink group-hover:text-brand">Open branches ›</p>
            </Link>
            <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-2.5">
              <Link href={`/admin/divisions/${r.id}/edit`} aria-label={`Edit ${r.name_en}`} className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink hover:bg-ink hover:text-white">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                Edit
              </Link>
              <DeleteIcon id={r.id} name={r.name_en} back="" action={deleteDivision} />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
