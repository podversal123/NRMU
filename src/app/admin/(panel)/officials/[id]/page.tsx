import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import UploadField from "../../../UploadField";
import { SubmitButton } from "../../../SubmitButton";
import { Card, Field, Notice, PageTitle, inputCls } from "../../../ui";
import { backCls, personFields, personFoot } from "../../PeopleUi";
import DesignationPick from "../DesignationPick";
import { GROUPS, groupOfScope, isGroup } from "../groups";
import { saveOfficial } from "../actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Office bearer" };

export default async function EditOfficial({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const isNew = id === "new";
  if (!isNew && !/^\d+$/.test(id)) notFound();
  const db = getDb();
  const [person] = isNew ? [] : await db.select().from(schema.officeBearers).where(
    admin.role === "division_admin" ? and(eq(schema.officeBearers.id, Number(id)), eq(schema.officeBearers.divisionId, admin.divisionId ?? -1)) : eq(schema.officeBearers.id, Number(id)),
  ).limit(1);
  if (!isNew && !person) notFound();

  const group = isNew ? (isGroup(sp.group) ? sp.group : null) : groupOfScope(person.scope);
  if (!group) notFound();
  if (admin.role === "division_admin" && group === "central") notFound();
  const divisionId = isNew ? Number(sp.division) || (admin.role === "division_admin" ? admin.divisionId : null) : person.divisionId;
  const branchId = isNew ? Number(sp.branch) || null : person.branchId;

  const [designations, [division], [branch]] = await Promise.all([
    db.select().from(schema.designations).where(inArray(schema.designations.scope, GROUPS[group].scopes)).orderBy(asc(schema.designations.sort)),
    divisionId ? db.select().from(schema.divisions).where(eq(schema.divisions.id, divisionId)).limit(1) : Promise.resolve([]),
    branchId ? db.select().from(schema.branches).where(eq(schema.branches.id, branchId)).limit(1) : Promise.resolve([]),
  ]);

  const back = sp.back ? `/admin/officials?${sp.back}` : "/admin/officials";
  const where = [division?.nameEn, branch?.nameEn].filter(Boolean).join(" · ") || "Central";

  return (
    <>
      <PageTitle title={isNew ? "Add person" : "Edit person"} sub={where} action={<Link href={back} className={backCls}><span aria-hidden="true" className="text-xl leading-none">←</span> Back</Link>} />
      {sp.error && <Notice kind="err">Name and designation are required.</Notice>}
      <form action={saveOfficial}>
        <input type="hidden" name="id" value={isNew ? "" : id} />
        <input type="hidden" name="group" value={group} />
        <input type="hidden" name="divisionId" value={divisionId ?? ""} />
        <input type="hidden" name="branchId" value={branchId ?? ""} />
        <input type="hidden" name="back" value={sp.back ?? ""} />
        <input type="hidden" name="nameHi" defaultValue={person?.nameHi ?? ""} />
        <Card>
          <div className={personFields}>
            <Field label="Name"><input name="nameEn" required defaultValue={person?.nameEn} className={inputCls} /></Field>
            <Field label="Designation">
              <DesignationPick options={designations.map((d) => ({ id: d.id, name: d.nameEn }))} initial={person?.designationId} canOther={!!GROUPS[group].other} />
            </Field>
            <Field label="Phone number"><input name="phone" inputMode="tel" defaultValue={person?.phone ?? ""} className={inputCls} /></Field>
            <Field label="Email ID"><input name="email" type="email" maxLength={120} defaultValue={person?.email ?? ""} className={inputCls} /></Field>
            <Field label="Date of birth"><input name="dob" type="date" defaultValue={person?.dob ?? ""} className={inputCls} /></Field>
          </div>
          <div className={personFoot}>
            <div className="w-full sm:w-80"><UploadField name="photo" label="Photo" kind="image" folder="officials" initial={person?.photoUrl ? [person.photoUrl] : []} /></div>
            <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" name="active" defaultChecked={person?.active ?? true} className="h-6 w-6" /> Show on website</label>
            <SubmitButton className="btn-primary w-full px-12 py-3 sm:ms-auto sm:w-auto">Save</SubmitButton>
          </div>
        </Card>
      </form>
    </>
  );
}
