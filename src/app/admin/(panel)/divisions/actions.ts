"use server";

import { and, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { noEmDash, slugify } from "@/lib/text";

const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const roles = ["super_admin", "editor"] as const;
const count = async (q: ReturnType<typeof sql>) => Number(((await getDb().execute(q)).rows as { n: number }[])[0]?.n ?? 0);

export async function saveDivision(form: FormData) {
  await requireAdmin([...roles]);
  const id = Number(str(form, "id", 12)) || 0;
  const nameEn = noEmDash(str(form, "nameEn"));
  if (!nameEn) redirect(`/admin/divisions/${id ? `${id}/edit` : "new"}?error=1`);
  // only the name, the Hindi name and "show" are asked for: the description, order and other languages are kept
  const values = { nameEn, nameHi: str(form, "nameHi") || null, active: form.get("active") === "on" };
  const db = getDb();
  if (id) {
    await db.update(schema.divisions).set(values).where(eq(schema.divisions.id, id));
    updateTag("divisions");
    redirect(`/admin/divisions/${id}?saved=1`);
  }
  const base = slugify(nameEn) || "division";
  const n = await count(sql`select count(*)::int as n from divisions where slug = ${base} or slug like ${base + "-%"}`);
  const [last] = await db.select({ m: sql<number>`coalesce(max(${schema.divisions.sort}), 0)` }).from(schema.divisions);
  const [row] = await db.insert(schema.divisions).values({ ...values, sort: Number(last?.m ?? 0) + 1, slug: n ? `${base}-${n + 1}` : base }).returning({ id: schema.divisions.id });
  updateTag("divisions");
  redirect(`/admin/divisions/${row.id}?saved=1`);
}

/** A division is removed only when it is empty, so no office bearer is ever left without a place. */
export async function deleteDivision(form: FormData) {
  await requireAdmin([...roles]);
  const id = Number(form.get("id"));
  if (!id) redirect("/admin/divisions");
  const branches = await count(sql`select count(*)::int as n from branches where division_id = ${id}`);
  const people = await count(sql`select count(*)::int as n from office_bearers where division_id = ${id}`);
  if (branches || people) redirect("/admin/divisions?error=notempty");
  await getDb().delete(schema.divisions).where(eq(schema.divisions.id, id));
  updateTag("divisions");
  redirect("/admin/divisions?deleted=1");
}

export async function saveBranch(form: FormData) {
  await requireAdmin([...roles]);
  const divisionId = Number(form.get("divisionId")) || 0;
  const id = Number(form.get("id")) || 0;
  const nameEn = noEmDash(str(form, "nameEn"));
  if (!divisionId) redirect("/admin/divisions");
  if (!nameEn) redirect(`/admin/divisions/${divisionId}/branch/${id || "new"}?error=1`);
  const db = getDb();
  const values = { nameEn, nameHi: str(form, "nameHi") || null };
  if (id) {
    await db.update(schema.branches).set(values).where(and(eq(schema.branches.id, id), eq(schema.branches.divisionId, divisionId)));
  } else {
    const [last] = await db.select({ m: sql<number>`coalesce(max(${schema.branches.sort}), -1)` }).from(schema.branches).where(eq(schema.branches.divisionId, divisionId));
    await db.insert(schema.branches).values({ ...values, divisionId, sort: Number(last?.m ?? -1) + 1 });
  }
  updateTag("divisions");
  redirect(`/admin/divisions/${divisionId}?saved=1`);
}

export async function deleteBranch(form: FormData) {
  await requireAdmin([...roles]);
  const id = Number(form.get("id"));
  const divisionId = Number(String(form.get("back") ?? "").match(/^\/admin\/divisions\/(\d+)$/)?.[1]);
  if (!id || !divisionId) redirect("/admin/divisions");
  const people = await count(sql`select count(*)::int as n from office_bearers where branch_id = ${id}`);
  if (people) redirect(`/admin/divisions/${divisionId}?error=notempty`);
  await getDb().delete(schema.branches).where(and(eq(schema.branches.id, id), eq(schema.branches.divisionId, divisionId)));
  updateTag("divisions");
  redirect(`/admin/divisions/${divisionId}?deleted=1`);
}
