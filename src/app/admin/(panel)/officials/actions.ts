"use server";

import { and, eq, ilike, max } from "drizzle-orm";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { deleteBlobs } from "@/lib/blob";
import { dobOf, emailOf, noEmDash } from "@/lib/text";
import { GROUPS, isGroup, type Group } from "./groups";

const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);

export async function saveOfficial(form: FormData) {
  const admin = await requireAdmin();
  const idRaw = str(form, "id", 12);
  const backRaw = str(form, "back", 120);
  const group = str(form, "group", 12);
  const here = `/admin/officials/${idRaw || "new"}?group=${group}${backRaw ? `&back=${encodeURIComponent(backRaw)}` : ""}`;
  const nameEn = noEmDash(str(form, "nameEn"));
  const picked = str(form, "designationId", 10);
  if (!nameEn || !picked || !isGroup(group)) redirect(`${here}&error=required`);
  const db = getDb();

  let designationId = Number(picked) || null;
  let scope: string;
  if (picked === "other") {
    // a title typed by hand becomes a new designation of this list, shown after the existing ones
    const title = noEmDash(str(form, "otherDesignation", 120));
    const other = GROUPS[group as Group].other;
    if (!title || !other) redirect(`${here}&error=required`);
    const [same] = await db.select().from(schema.designations).where(and(eq(schema.designations.scope, other!), ilike(schema.designations.nameEn, title))).limit(1);
    if (same) designationId = same.id;
    else {
      const [last] = await db.select({ m: max(schema.designations.sort) }).from(schema.designations).where(eq(schema.designations.scope, other!));
      const [row] = await db.insert(schema.designations).values({ scope: other!, nameEn: title, sort: (last?.m ?? 0) + 1 }).returning({ id: schema.designations.id });
      designationId = row.id;
    }
    scope = other!;
  } else {
    const [d] = designationId ? await db.select().from(schema.designations).where(eq(schema.designations.id, designationId)).limit(1) : [];
    // only a designation of the list the person is in can be chosen
    if (!d || !GROUPS[group as Group].scopes.includes(d.scope)) redirect(`${here}&error=required`);
    scope = d!.scope;
  }

  let divisionId = Number(str(form, "divisionId", 10)) || null;
  // Division admins can only manage people of their own division, and not central posts.
  if (admin.role === "division_admin") {
    divisionId = admin.divisionId;
    if (scope === "central") redirect(`${here}&error=required`);
  }
  // a branch belongs to one division: a person cannot be put in another division's branch
  const branchId = Number(str(form, "branchId", 10)) || null;
  if (branchId) {
    const [branch] = await db.select({ divisionId: schema.branches.divisionId }).from(schema.branches).where(eq(schema.branches.id, branchId)).limit(1);
    if (!branch || (divisionId && branch.divisionId !== divisionId)) redirect(`${here}&error=required`);
    divisionId = branch!.divisionId;
  }

  // only what the form asks for is written, so older details of a person (address, place, order) are kept
  const values = {
    scope,
    divisionId,
    branchId,
    nameEn,
    nameHi: str(form, "nameHi") || null,
    designationId,
    phone: str(form, "phone", 100) || null,
    email: emailOf(str(form, "email", 120)),
    dob: dobOf(str(form, "dob", 10)),
    photoUrl: str(form, "photo", 600) || null,
    active: form.get("active") === "on",
  };

  const id = Number(idRaw);
  if (id) {
    const cond = admin.role === "division_admin" ? and(eq(schema.officeBearers.id, id), eq(schema.officeBearers.divisionId, admin.divisionId ?? -1)) : eq(schema.officeBearers.id, id);
    const [before] = await db.select({ photoUrl: schema.officeBearers.photoUrl }).from(schema.officeBearers).where(cond).limit(1);
    await db.update(schema.officeBearers).set(values).where(cond);
    if (before && before.photoUrl !== values.photoUrl) await deleteBlobs([before.photoUrl]);
  } else {
    await db.insert(schema.officeBearers).values(values);
  }
  updateTag("officials");
  updateTag("divisions");
  redirect(`/admin/officials?${backRaw ? `${backRaw}&` : ""}saved=1`);
}

export async function deleteOfficial(form: FormData) {
  const admin = await requireAdmin();
  const id = Number(form.get("id"));
  const back = str(form, "back", 120);
  if (id) {
    const cond = admin.role === "division_admin" ? and(eq(schema.officeBearers.id, id), eq(schema.officeBearers.divisionId, admin.divisionId ?? -1)) : eq(schema.officeBearers.id, id);
    const [row] = await getDb().delete(schema.officeBearers).where(cond).returning({ photoUrl: schema.officeBearers.photoUrl });
    await deleteBlobs([row?.photoUrl]);
    updateTag("officials");
    updateTag("divisions");
  }
  redirect(`/admin/officials?${back ? `${back}&` : ""}deleted=1`);
}

/** Puts a person on the website or takes them off it; nothing else of theirs changes. */
export async function showOfficial(form: FormData) {
  const admin = await requireAdmin();
  const id = Number(form.get("id"));
  if (!id) return;
  const cond = admin.role === "division_admin" ? and(eq(schema.officeBearers.id, id), eq(schema.officeBearers.divisionId, admin.divisionId ?? -1)) : eq(schema.officeBearers.id, id);
  await getDb().update(schema.officeBearers).set({ active: form.get("show") === "1" }).where(cond);
  updateTag("officials");
  updateTag("divisions");
}
