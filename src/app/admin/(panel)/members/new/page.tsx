import Link from "next/link";
import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { PageTitle } from "../../../ui";
import AddForm from "./AddForm";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Add member" };

export default async function NewMember() {
  const admin = await requireAdmin(["super_admin", "division_admin"]);
  const db = getDb();
  const [divisions, branches, departments] = await Promise.all([
    db.select({ id: schema.divisions.id, nameEn: schema.divisions.nameEn }).from(schema.divisions).orderBy(asc(schema.divisions.sort)),
    db.select({ id: schema.branches.id, divisionId: schema.branches.divisionId, nameEn: schema.branches.nameEn }).from(schema.branches).orderBy(asc(schema.branches.divisionId), asc(schema.branches.sort)),
    db.select({ id: schema.departments.id, nameEn: schema.departments.nameEn }).from(schema.departments).orderBy(asc(schema.departments.sort)),
  ]);
  return (
    <>
      <PageTitle title="Add member" sub="The member can sign in straight away." action={<Link href="/admin/members" className="inline-block py-2 text-sm font-semibold text-brand">← All members</Link>} />
      <AddForm divisions={divisions} branches={branches} departments={departments} ownDivision={admin.role === "division_admin" ? (admin.divisionId ?? -1) : null} />
    </>
  );
}
