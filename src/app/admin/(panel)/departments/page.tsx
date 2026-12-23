import Link from "next/link";
import { asc, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { Notice, PageTitle } from "../../ui";
import DeleteIcon from "../DeleteIcon";
import { deleteDepartment } from "./actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Departments" };

export default async function DepartmentsAdmin({ searchParams }: { searchParams: Promise<{ saved?: string; deleted?: string }> }) {
  await requireAdmin(["super_admin"]);
  const sp = await searchParams;
  const db = getDb();
  const [rows, used] = await Promise.all([
    db.select().from(schema.departments).orderBy(asc(schema.departments.sort), asc(schema.departments.id)),
    db.execute(sql`select department_id as id, count(*)::int as n from members where department_id is not null group by department_id`),
  ]);
  const count = new Map(((((used as unknown as { rows?: { id: number; n: number }[] }).rows ?? used) as { id: number; n: number }[])).map((r) => [r.id, r.n]));

  return (
    <>
      <PageTitle title="Departments" action={<Link href="/admin/departments/new" className="btn-primary px-5 py-2.5 text-sm">+ Add department</Link>} />
      {sp.saved && <Notice>Saved.</Notice>}
      {sp.deleted && <Notice>Deleted.</Notice>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((d) => {
          const n = count.get(d.id) ?? 0;
          return (
            <article key={d.id} className={`flex min-w-0 flex-col rounded-xl border border-line bg-white shadow-[0_2px_10px_-4px_rgba(111,26,23,0.18)] ${d.active ? "" : "opacity-60"}`}>
              <div className="flex-1 p-5">
                <h3 className="text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{d.nameEn}</h3>
                {d.nameHi && <p className="text-sm text-muted">{d.nameHi}</p>}
                <p className="mt-2 text-sm font-semibold text-brand">{n} {n === 1 ? "member" : "members"}</p>
                {!d.active && <p className="mt-1 text-xs font-bold uppercase text-muted">Hidden</p>}
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-2.5">
                <Link href={`/admin/departments/${d.id}`} aria-label={`Edit ${d.nameEn}`} className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink hover:bg-ink hover:text-white">
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                  Edit
                </Link>
                <DeleteIcon id={d.id} name={d.nameEn} back="" action={deleteDepartment} />
              </div>
            </article>
          );
        })}
      </div>
      {rows.length === 0 && <p className="rounded-xl border border-dashed border-line bg-white px-4 py-8 text-center text-muted">No departments yet.</p>}
    </>
  );
}
