"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { noEmDash } from "@/lib/text";

const str = (f: FormData, k: string, max = 120) => String(f.get(k) ?? "").trim().slice(0, max);

export async function saveDepartment(form: FormData) {
  await requireAdmin(["super_admin"]);
  const id = Number(form.get("id")) || 0;
  const nameEn = noEmDash(str(form, "nameEn"));
  if (!nameEn) redirect(`/admin/departments/${id || "new"}?error=name`);
  const db = getDb();
  // only the name, the Hindi name and "show" are asked for: the order and other languages of a department are kept
  const values = { nameEn, nameHi: str(form, "nameHi") || null, active: form.get("active") === "on" };
  if (id) {
    await db.update(schema.departments).set(values).where(eq(schema.departments.id, id));
  } else {
    const rows = await db.select({ sort: schema.departments.sort }).from(schema.departments);
    await db.insert(schema.departments).values({ ...values, sort: Math.max(0, ...rows.map((r) => r.sort)) + 1 });
  }
  updateTag("departments");
  redirect("/admin/departments?saved=1");
}

/** Members of a deleted department are kept; they are just left without a department. */
export async function deleteDepartment(form: FormData) {
  await requireAdmin(["super_admin"]);
  const id = Number(form.get("id"));
  if (id) {
    await getDb().delete(schema.departments).where(eq(schema.departments.id, id));
    updateTag("departments");
  }
  redirect("/admin/departments?deleted=1");
}
