import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { Notice, PageTitle } from "../../ui";
import { backCls, Section, UnitList, withList, type Person } from "../PeopleUi";
import { deleteOfficial, showOfficial } from "./actions";
import { GROUPS, type Group } from "./groups";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Office bearers" };

export default async function OfficialsAdmin({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const isDivAdmin = admin.role === "division_admin";
  const db = getDb();
  const divisions = await db.select().from(schema.divisions).orderBy(asc(schema.divisions.sort));
  const visible = isDivAdmin ? divisions.filter((d) => d.id === admin.divisionId) : divisions;

  // what is being shown: the central office, or one division, or one branch of it
  let unit = sp.unit ?? (isDivAdmin ? String(admin.divisionId) : "central");
  if (isDivAdmin && unit === "central") unit = String(admin.divisionId);
  const division = unit === "central" ? null : visible.find((d) => String(d.id) === unit) ?? null;
  if (unit !== "central" && !division) unit = "central";
  const isCentral = unit === "central" && !isDivAdmin;

  const branches = division ? await db.select().from(schema.branches).where(eq(schema.branches.divisionId, division.id)).orderBy(asc(schema.branches.sort), asc(schema.branches.id)) : [];
  const branch = division ? branches.find((b) => String(b.id) === sp.branch) ?? null : null;

  const rows = await db
    .select({ id: schema.officeBearers.id, name: schema.officeBearers.nameEn, designation: schema.designations.nameEn, place: schema.officeBearers.placeLabel, phone: schema.officeBearers.phone, email: schema.officeBearers.email, dob: schema.officeBearers.dob, photo: schema.officeBearers.photoUrl, active: schema.officeBearers.active, scope: schema.officeBearers.scope, divisionId: schema.officeBearers.divisionId, branchId: schema.officeBearers.branchId })
    .from(schema.officeBearers)
    .leftJoin(schema.designations, eq(schema.designations.id, schema.officeBearers.designationId))
    .where(isCentral ? eq(schema.officeBearers.scope, "central") : division ? eq(schema.officeBearers.divisionId, division.id) : undefined)
    .orderBy(asc(schema.designations.sort), asc(schema.officeBearers.sort), asc(schema.officeBearers.id));

  const inGroup = (g: Group, list: typeof rows) => list.filter((r) => GROUPS[g].scopes.includes(r.scope)) as Person[];
  // opened from Divisions & branches: Back returns there, also after adding, editing or deleting someone
  const fromDivisions = sp.from === "divisions" && Boolean(branch) && admin.role !== "division_admin";
  const back = isCentral ? "unit=central" : division ? `unit=${division.id}${branch ? `&branch=${branch.id}` : ""}${fromDivisions ? "&from=divisions" : ""}` : "unit=central";
  const add = (g: Group) => `/admin/officials/new?group=${g}${division ? `&division=${division.id}` : ""}${branch ? `&branch=${branch.id}` : ""}&back=${encodeURIComponent(back)}`;

  return (
    <>
      <PageTitle title="Office bearers" />
      {sp.deleted && <Notice>Deleted.</Notice>}
      {sp.saved && <Notice>Saved. The public website is updated.</Notice>}

      <div className={isDivAdmin ? "" : withList}>
        {!isDivAdmin && (
          <UnitList
            central={{ href: "/admin/officials?unit=central", label: "Central office bearers", active: isCentral }}
            divisions={visible.map((d) => ({ href: `/admin/officials?unit=${d.id}`, label: d.nameEn, active: division?.id === d.id }))}
          />
        )}
        <div className="min-w-0">
      {isCentral && <Section editBase="/admin/officials" deleteAction={deleteOfficial} showAction={showOfficial} title="Central office bearers" people={inGroup("central", rows)} addHref={add("central")} back={back} />}

      {division && !branch && (
        <>
          <h2 className="mb-5 text-2xl font-bold">{division.nameEn}</h2>
          <Section editBase="/admin/officials" deleteAction={deleteOfficial} showAction={showOfficial} title="President and Secretary" people={inGroup("leaders", rows.filter((r) => r.scope.startsWith("division_")))} addHref={add("leaders")} back={back} />
          <Section editBase="/admin/officials" deleteAction={deleteOfficial} showAction={showOfficial} title="Divisional committee" people={inGroup("body", rows)} addHref={add("body")} back={back} />
          <section className="mb-10">
            <h2 className="mb-4 border-b-2 border-brand pb-2 text-xl font-bold">Branches</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {branches.map((b) => {
                const n = rows.filter((r) => r.branchId === b.id).length;
                return (
                  <Link key={b.id} href={`/admin/officials?unit=${division.id}&branch=${b.id}`} className="group flex min-h-24 items-center gap-4 rounded-xl border-2 border-line bg-white px-5 py-4 transition-colors hover:border-brand">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#f7efdc] font-display text-lg font-semibold text-brand ring-2 ring-signal">{n}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[1.05rem] font-semibold leading-snug group-hover:text-brand [overflow-wrap:anywhere]">{b.nameEn}</span>
                      <span className="mt-0.5 block text-sm text-muted">{n === 1 ? "1 person" : `${n} people`}</span>
                    </span>
                    <span aria-hidden="true" className="text-2xl text-muted group-hover:text-brand">›</span>
                  </Link>
                );
              })}
              {branches.length === 0 && <p className="text-muted">No branches in this division.</p>}
            </div>
          </section>
        </>
      )}

      {division && branch && (
        <>
          <Link href={fromDivisions ? `/admin/divisions/${division.id}` : `/admin/officials?unit=${division.id}`} className={`mb-5 ${backCls}`}><span aria-hidden="true" className="text-xl leading-none">←</span> Back to {division.nameEn}</Link>
          <h2 className="mb-5 text-2xl font-bold">{branch.nameEn}</h2>
          <Section editBase="/admin/officials" deleteAction={deleteOfficial} showAction={showOfficial} title="President and Secretary" people={inGroup("bleaders", rows.filter((r) => r.branchId === branch.id))} addHref={add("bleaders")} back={back} />
          <Section editBase="/admin/officials" deleteAction={deleteOfficial} showAction={showOfficial} title="Branch committee" people={inGroup("bbody", rows.filter((r) => r.branchId === branch.id))} addHref={add("bbody")} back={back} />
        </>
      )}
        </div>
      </div>
    </>
  );
}
