import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import UploadField from "../../../../../UploadField";
import { SubmitButton } from "../../../../../SubmitButton";
import { Card, Field, Notice, PageTitle, inputCls } from "../../../../../ui";
import { backCls, personFields, personFoot } from "../../../../PeopleUi";
import WingDesignationPick from "../../../WingDesignationPick";
import { saveMember } from "../../../actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Committee member" };

export default async function MemberForm({ params, searchParams }: { params: Promise<{ wing: string; id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin(["super_admin", "editor"]);
  const { wing, id } = await params;
  const sp = await searchParams;
  if (wing !== "women" && wing !== "youth") notFound();
  const isNew = id === "new";
  if (!isNew && !/^\d+$/.test(id)) notFound();
  const db = getDb();
  const [m] = isNew ? [] : await db.select().from(schema.committeeMembers).where(and(eq(schema.committeeMembers.id, Number(id)), eq(schema.committeeMembers.wing, wing))).limit(1);
  if (!isNew && !m) notFound();
  const divisionId = isNew ? Number(sp.division) || null : m.divisionId;
  const [[division], used] = await Promise.all([
    divisionId ? db.select().from(schema.divisions).where(eq(schema.divisions.id, divisionId)).limit(1) : Promise.resolve([]),
    db.selectDistinct({ d: schema.committeeMembers.designationEn }).from(schema.committeeMembers).where(and(eq(schema.committeeMembers.wing, wing), isNotNull(schema.committeeMembers.designationEn))).orderBy(asc(schema.committeeMembers.designationEn)),
  ]);
  const options = [...new Set(["President", "Secretary", "Member", ...used.map((u) => u.d!)])];
  const back = sp.back?.startsWith(`/admin/wings/${wing}`) ? sp.back : `/admin/wings/${wing}`;

  return (
    <>
      <PageTitle title={isNew ? "Add person" : "Edit person"} sub={division?.nameEn ?? "Central committee"} action={<Link href={back} className={backCls}><span aria-hidden="true" className="text-xl leading-none">←</span> Back</Link>} />
      {sp.error && <Notice kind="err">Name and designation are required.</Notice>}
      <form action={saveMember}>
        <input type="hidden" name="id" value={isNew ? "" : id} />
        <input type="hidden" name="wing" value={wing} />
        <input type="hidden" name="back" value={back} />
        <input type="hidden" name="divisionId" value={divisionId ?? ""} />
        <input type="hidden" name="nameHi" defaultValue={m?.nameHi ?? ""} />
        <Card>
          <div className={personFields}>
            <Field label="Name"><input name="nameEn" required defaultValue={m?.nameEn} className={inputCls} /></Field>
            <Field label="Designation"><WingDesignationPick options={options} initial={m?.designationEn ?? ""} /></Field>
            {divisionId && <Field label="Branch" hint="Only if this person is from a branch. Leave empty for the division committee."><input name="branchName" defaultValue={m?.branchName ?? ""} className={inputCls} /></Field>}
            <Field label="Phone number"><input name="phone" inputMode="tel" defaultValue={m?.phone ?? ""} className={inputCls} /></Field>
            <Field label="Email ID"><input name="email" type="email" maxLength={120} defaultValue={m?.email ?? ""} className={inputCls} /></Field>
            <Field label="Date of birth"><input name="dob" type="date" defaultValue={m?.dob ?? ""} className={inputCls} /></Field>
          </div>
          <div className={personFoot}>
            <div className="w-full sm:w-80"><UploadField name="photo" label="Photo" kind="image" folder="wings" initial={m?.photoUrl ? [m.photoUrl] : []} /></div>
            <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" name="active" defaultChecked={m?.active ?? true} className="h-6 w-6" /> Show on website</label>
            <SubmitButton className="btn-primary w-full px-12 py-3 sm:ms-auto sm:w-auto">Save</SubmitButton>
          </div>
        </Card>
      </form>
    </>
  );
}
