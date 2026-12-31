"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { deleteBlobs, isOwnBlobUrl } from "@/lib/blob";
import { dobOf, emailOf, noEmDash } from "@/lib/text";

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const roles = ["super_admin", "editor"] as const;
const WINGS = ["women", "youth"] as const;
const wingOf = (f: FormData) => WINGS.find((w) => w === str(f, "wing", 8)) ?? "women";
const backOf = (f: FormData, wing: string) => {
  const b = str(f, "back", 200);
  return b.startsWith(`/admin/wings/${wing}`) && !b.includes("//") ? b : `/admin/wings/${wing}`;
};
const flag = (b: string, k: string) => `${b}${b.includes("?") ? "&" : "?"}${k}=1`;
const phoneOf = (v: string) => {
  const d = v.replace(/[^\d+]/g, "");
  return d.replace(/\D/g, "").length >= 6 ? d.slice(0, 16) : null;
};

export async function saveMember(form: FormData) {
  await requireAdmin([...roles]);
  const wing = wingOf(form);
  const back = backOf(form, wing);
  const id = Number(form.get("id")) || 0;
  const nameEn = noEmDash(str(form, "nameEn"));
  const pick = str(form, "designationPick", 120);
  const designationEn = noEmDash(pick === "__other" ? str(form, "designationEn", 120) : pick);
  const here = `/admin/wings/${wing}/member/${id || "new"}?back=${encodeURIComponent(back)}`;
  if (!nameEn || !designationEn) redirect(`${here}&error=1`);

  const db = getDb();
  // a post that is already used keeps its Hindi and other-language text; a new one is filled in on the form
  const [same] = await db.select().from(schema.committeeMembers).where(and(eq(schema.committeeMembers.wing, wing), eq(schema.committeeMembers.designationEn, designationEn))).limit(1);
  const designationHi = pick === "__other" ? str(form, "designationHi", 120) || null : same?.designationHi ?? null;
  const designationI18n = same?.i18n?.designation ?? {};

  const photo = str(form, "photo", 600);
  const values = {
    nameEn,
    nameHi: str(form, "nameHi") || null,
    designationEn,
    designationHi,
    divisionId: Number(str(form, "divisionId", 10)) || null,
    branchName: noEmDash(str(form, "branchName", 120)) || null,
    phone: phoneOf(str(form, "phone", 30)),
    email: emailOf(str(form, "email", 120)),
    dob: dobOf(str(form, "dob", 10)),
    photoUrl: isOwnBlobUrl(photo) ? photo : null,
    active: form.get("active") === "on",
  };

  if (id) {
    const [before] = await db.select().from(schema.committeeMembers).where(eq(schema.committeeMembers.id, id)).limit(1);
    const changed = before?.designationEn !== designationEn;
    await db.update(schema.committeeMembers).set({ ...values, i18n: { ...(before?.i18n ?? {}), ...(changed ? { designation: designationI18n } : {}) } }).where(eq(schema.committeeMembers.id, id));
    if (before?.photoUrl && before.photoUrl !== values.photoUrl) await deleteBlobs([before.photoUrl]);
  } else {
    await db.insert(schema.committeeMembers).values({ ...values, wing, i18n: { name: {}, designation: designationI18n } });
  }
  updateTag("committee");
  redirect(flag(back, "saved"));
}

export async function deleteMember(form: FormData) {
  await requireAdmin([...roles]);
  const id = Number(form.get("id"));
  const back = str(form, "back", 200);
  if (id) {
    const [row] = await getDb().delete(schema.committeeMembers).where(eq(schema.committeeMembers.id, id)).returning({ photoUrl: schema.committeeMembers.photoUrl });
    await deleteBlobs([row?.photoUrl]);
    updateTag("committee");
  }
  redirect(flag(back.startsWith("/admin/wings/") && !back.includes("//") ? back : "/admin/wings/women", "deleted"));
}

/** Puts a member on the website or takes them off it; nothing else of theirs changes. */
export async function showMember(form: FormData) {
  await requireAdmin([...roles]);
  const id = Number(form.get("id"));
  if (!id) return;
  await getDb().update(schema.committeeMembers).set({ active: form.get("show") === "1" }).where(eq(schema.committeeMembers.id, id));
  updateTag("committee");
}
