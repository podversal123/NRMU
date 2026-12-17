import Dropdown from "@/components/Dropdown";
import Link from "next/link";
import { and, asc, eq, ilike } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { Badge, filterBtn, filterSelectCls, LinkButton, Notice, PageTitle, SearchField, toolbarCls, td, th } from "../../ui";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Office bearers" };
export const SCOPE_LABEL: Record<string, string> = {
  central: "Central",
  division_president: "Division president",
  division_secretary: "Division secretary",
  division_body: "Division committee",
  branch_president: "Branch president",
  branch_secretary: "Branch secretary",
  branch_body: "Branch committee",
};

export default async function OfficialsAdmin({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const scope = sp.scope && SCOPE_LABEL[sp.scope] ? sp.scope : undefined;
  const db = getDb();
  const where = and(
    q ? ilike(schema.officeBearers.nameEn, `%${q}%`) : undefined,
    scope ? eq(schema.officeBearers.scope, scope) : undefined,
    admin.role === "division_admin" ? eq(schema.officeBearers.divisionId, admin.divisionId ?? -1) : undefined,
  );
  const rows = await db
    .select({ id: schema.officeBearers.id, name: schema.officeBearers.nameEn, designation: schema.designations.nameEn, scope: schema.officeBearers.scope, division: schema.divisions.nameEn, active: schema.officeBearers.active, featured: schema.officeBearers.featured })
    .from(schema.officeBearers)
    .leftJoin(schema.divisions, eq(schema.divisions.id, schema.officeBearers.divisionId))
    .leftJoin(schema.designations, eq(schema.designations.id, schema.officeBearers.designationId))
    .where(where)
    .orderBy(asc(schema.officeBearers.scope), asc(schema.officeBearers.sort), asc(schema.officeBearers.id));

  return (
    <>
      <PageTitle title="Office bearers" sub={`${rows.length} people`} action={<LinkButton href="/admin/officials/new">+ Add person</LinkButton>} />
      {sp.deleted && <Notice>Deleted.</Notice>}
      <div className="overflow-hidden rounded-xl border border-line bg-white">
      <form className={toolbarCls}>
        <SearchField name="q" defaultValue={q} placeholder="Search by name" />
        <Dropdown name="scope" defaultValue={scope ?? ""} aria-label="Role" className={filterSelectCls}>
          <option value="">All roles</option>
          {Object.entries(SCOPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Dropdown>
        <button className={filterBtn}>Filter</button>
        {(q || scope) && <Link href="/admin/officials" className="px-2 py-3 text-sm font-semibold text-brand">Clear</Link>}
      </form>
      <div className="overflow-x-auto">
        <table className="w-full text-[0.95rem]">
          <thead className="border-b-2 border-brand bg-white"><tr><th className={th}>Name</th><th className={th}>Designation</th><th className={th}>Role</th><th className={th}>Division</th><th className={th}>Status</th></tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-paper">
                <td className={td}><Link href={`/admin/officials/${r.id}`} className="font-semibold hover:text-brand">{r.name}</Link>{r.featured && <span className="ml-2 rounded bg-signal px-1.5 py-0.5 text-[0.65rem] font-bold uppercase">Home</span>}</td>
                <td className={td}>{r.designation}</td>
                <td className={td}>{SCOPE_LABEL[r.scope] ?? r.scope}</td>
                <td className={td}>{r.division ?? "-"}</td>
                <td className={td}><Badge tone={r.active ? "ok" : "off"}>{r.active ? "Active" : "Hidden"}</Badge></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted">Nobody found.</td></tr>}
          </tbody>
        </table>
      </div>
      </div>
    </>
  );
}
