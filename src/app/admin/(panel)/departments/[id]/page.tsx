import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { SubmitButton } from "../../../SubmitButton";
import { Card, Field, Notice, PageTitle, inputCls } from "../../../ui";
import { backCls } from "../../PeopleUi";
import { saveDepartment } from "../actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Department" };

export default async function DepartmentForm({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  await requireAdmin(["super_admin"]);
  const { id } = await params;
  const sp = await searchParams;
  const isNew = id === "new";
  if (!isNew && !/^\d+$/.test(id)) notFound();
  const [d] = isNew ? [] : await getDb().select().from(schema.departments).where(eq(schema.departments.id, Number(id))).limit(1);
  if (!isNew && !d) notFound();

  return (
    <>
      <PageTitle title={isNew ? "Add department" : "Edit department"} action={<Link href="/admin/departments" className={backCls}><span aria-hidden="true" className="text-xl leading-none">←</span> Back</Link>} />
      {sp.error && <Notice kind="err">A department needs a name.</Notice>}
      <form action={saveDepartment} className="max-w-2xl">
        <input type="hidden" name="id" value={isNew ? "" : id} />
        <input type="hidden" name="nameHi" defaultValue={d?.nameHi ?? ""} />
        <Card className="space-y-5">
          <Field label="Department name"><input name="nameEn" required defaultValue={d?.nameEn} className={inputCls} /></Field>
          <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" name="active" defaultChecked={d?.active ?? true} className="h-6 w-6" /> Show on website</label>
          <SubmitButton className="btn-primary w-full px-6 py-3">Save</SubmitButton>
        </Card>
      </form>
    </>
  );
}
