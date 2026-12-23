import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { SubmitButton } from "../../../../../SubmitButton";
import { Card, Field, Notice, PageTitle, inputCls } from "../../../../../ui";
import { backCls } from "../../../../PeopleUi";
import { saveBranch } from "../../../actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Branch" };

export default async function BranchForm({ params, searchParams }: { params: Promise<{ id: string; bid: string }>; searchParams: Promise<{ error?: string }> }) {
  await requireAdmin(["super_admin", "editor"]);
  const { id, bid } = await params;
  const sp = await searchParams;
  const isNew = bid === "new";
  if (!/^\d+$/.test(id) || (!isNew && !/^\d+$/.test(bid))) notFound();
  const db = getDb();
  const [d] = await db.select().from(schema.divisions).where(eq(schema.divisions.id, Number(id))).limit(1);
  if (!d) notFound();
  const [b] = isNew ? [] : await db.select().from(schema.branches).where(and(eq(schema.branches.id, Number(bid)), eq(schema.branches.divisionId, d.id))).limit(1);
  if (!isNew && !b) notFound();

  return (
    <>
      <PageTitle title={isNew ? "Add branch" : "Edit branch"} sub={d.nameEn} action={<Link href={`/admin/divisions/${d.id}`} className={backCls}><span aria-hidden="true" className="text-xl leading-none">←</span> Back</Link>} />
      {sp.error && <Notice kind="err">Branch name is required.</Notice>}
      <form action={saveBranch} className="max-w-2xl">
        <input type="hidden" name="id" value={isNew ? "" : bid} />
        <input type="hidden" name="divisionId" value={d.id} />
        <input type="hidden" name="nameHi" defaultValue={b?.nameHi ?? ""} />
        <Card className="space-y-5">
          <Field label="Branch name"><input name="nameEn" required defaultValue={b?.nameEn} className={inputCls} /></Field>
          <SubmitButton className="btn-primary w-full px-6 py-3">Save</SubmitButton>
        </Card>
      </form>
    </>
  );
}
