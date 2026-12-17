"use server";

import { randomInt } from "node:crypto";
import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db";
import { requireAdmin, type AdminSession } from "@/lib/auth";
import { hashPassword } from "@/lib/hash";
import { saveAvatar } from "@/lib/avatar";
import { deleteBlobs } from "@/lib/blob";

const { members } = schema;
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const num = (f: FormData, k: string) => Number(str(f, k, 10)) || null;

/** Super admins manage every member; a division admin only the members of their own division. Nobody else touches members. */
const actor = () => requireAdmin(["super_admin", "division_admin"]);
const scope = (a: AdminSession): SQL | undefined => (a.role === "division_admin" ? eq(members.divisionId, a.divisionId ?? -1) : undefined);

const NEXT: Record<string, { to: string; from: string[] }> = {
  approve: { to: "active", from: ["pending"] },
  reject: { to: "rejected", from: ["pending"] },
  suspend: { to: "suspended", from: ["active"] },
  reactivate: { to: "active", from: ["suspended", "rejected"] },
};

/** The same change for every ticked member. Approving is also what gives the membership its number. */
export async function bulkMembers(form: FormData) {
  const a = await actor();
  const intent = str(form, "intent", 12);
  const step = NEXT[intent];
  const ids = form.getAll("ids").map(Number).filter(Boolean).slice(0, 500);
  const back = str(form, "back", 300).startsWith("/admin/members") ? str(form, "back", 300) : "/admin/members";
  if (!step || !ids.length) redirect(back);

  const where = and(inArray(members.id, ids), inArray(members.status, step.from), scope(a));
  if (step.to === "active") {
    await getDb().execute(sql`
      update members set status = 'active', approved_by = ${a.id}, approved_at = coalesce(approved_at, now()),
        membership_no = coalesce(membership_no, 'NRMU-' || lpad(id::text, 6, '0')), failed_attempts = 0, locked_until = null
      where id in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)}) and status in (${sql.join(step.from.map((s) => sql`${s}`), sql`, `)})
        ${a.role === "division_admin" ? sql`and division_id = ${a.divisionId ?? -1}` : sql``}`);
  } else {
    await getDb().update(members).set({ status: step.to }).where(where);
  }
  redirect(`${back}${back.includes("?") ? "&" : "?"}done=${intent}`);
}

const isMobile = (v: string) => /^[6-9]\d{9}$/.test(v);
const cleanMobile = (v: string) => v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "");
const mobileTaken = async (mobile: string, except = 0) => {
  const [row] = await getDb().select({ id: members.id }).from(members).where(eq(members.mobile, mobile)).limit(1);
  return Boolean(row && row.id !== except);
};
const branchFits = async (branchId: number | null, divisionId: number) => {
  if (!branchId) return true;
  const [b] = await getDb().select({ divisionId: schema.branches.divisionId }).from(schema.branches).where(eq(schema.branches.id, branchId)).limit(1);
  return b?.divisionId === divisionId;
};

export type AddState = { error?: string; values?: Record<string, string>; added?: { id: number; name: string; mobile: string; temp: string } };

/** The office adds a member directly: active at once, with a temporary password to hand over. */
export async function createMember(_prev: AddState, form: FormData): Promise<AddState> {
  const a = await actor();
  const name = str(form, "name", 120);
  const mobile = cleanMobile(str(form, "mobile", 20));
  const email = str(form, "email", 160);
  const divisionId = a.role === "division_admin" ? a.divisionId : num(form, "divisionId");
  const branchId = num(form, "branchId");
  const values = Object.fromEntries(["name", "mobile", "email", "divisionId", "branchId", "departmentId", "designation"].map((k) => [k, str(form, k, 160)]));
  const fail = (error: string): AddState => ({ error, values });

  if (name.length < 2 || !divisionId) return fail("A name and a division are required.");
  if (!isMobile(mobile)) return fail("Enter a 10 digit mobile number. The member signs in with it.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("That email address does not look right.");
  if (!(await branchFits(branchId, divisionId))) return fail("The branch must belong to the chosen division.");
  if (await mobileTaken(mobile)) return fail("A member with this mobile number already exists.");
  const photo = await saveAvatar(form.get("photo"));
  if (photo.error) return fail("That photo could not be used. Choose a JPG or PNG picture.");

  const temp = makeTemp();
  const [row] = await getDb()
    .insert(members)
    .values({
      name,
      mobile,
      email: email || null,
      divisionId,
      branchId,
      departmentId: num(form, "departmentId"),
      designation: str(form, "designation", 120) || null,
      photoUrl: photo.url ?? null,
      passwordHash: await hashPassword(temp),
      mustChangePassword: true,
      status: "active",
      approvedBy: a.id,
      approvedAt: new Date(),
    })
    .onConflictDoNothing()
    .returning({ id: members.id });
  if (!row) return fail("A member with this mobile number already exists.");
  await getDb().execute(sql`update members set membership_no = 'NRMU-' || lpad(id::text, 6, '0') where id = ${row.id} and membership_no is null`);
  return { added: { id: row.id, name, mobile, temp } };
}

export async function saveMember(form: FormData) {
  const a = await actor();
  const id = Number(form.get("id"));
  if (!id) redirect("/admin/members");
  const name = str(form, "name", 120);
  const email = str(form, "email", 160);
  const divisionId = a.role === "division_admin" ? a.divisionId : num(form, "divisionId");
  const branchId = num(form, "branchId");
  if (name.length < 2 || !divisionId) redirect(`/admin/members/${id}?error=required`);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect(`/admin/members/${id}?error=email`);

  const mobile = cleanMobile(str(form, "mobile", 20));
  if (!isMobile(mobile)) redirect(`/admin/members/${id}?error=mobile`);
  const db = getDb();
  const [before] = await db.select({ photoUrl: members.photoUrl }).from(members).where(and(eq(members.id, id), scope(a))).limit(1);
  if (!before) redirect("/admin/members");
  if (!(await branchFits(branchId, divisionId))) redirect(`/admin/members/${id}?error=branch`);
  if (await mobileTaken(mobile, id)) redirect(`/admin/members/${id}?error=taken`);
  const photo = await saveAvatar(form.get("photo"));
  if (photo.error) redirect(`/admin/members/${id}?error=photo`);
  const photoUrl = photo.url ?? (form.get("removePhoto") === "on" ? null : before.photoUrl);
  const valid = str(form, "validUntil", 10);
  await db
    .update(members)
    .set({
      name,
      mobile,
      photoUrl,
      email: email || null,
      divisionId,
      branchId,
      departmentId: num(form, "departmentId"),
      designation: str(form, "designation", 120) || null,
      validUntil: /^\d{4}-\d{2}-\d{2}$/.test(valid) ? valid : null,
    })
    .where(and(eq(members.id, id), scope(a)));
  if (before.photoUrl && before.photoUrl !== photoUrl) await deleteBlobs([before.photoUrl]);
  redirect(`/admin/members/${id}?saved=1`);
}

// Letters and digits that cannot be mistaken for each other when read out over the phone.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
const makeTemp = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export type ResetState = { temp?: string; error?: string };

/** Gives a member a temporary password (shown once, here only) and makes them choose their own at the next sign-in. */
export async function resetMemberPassword(_prev: ResetState, form: FormData): Promise<ResetState> {
  const a = await actor();
  const id = Number(form.get("id"));
  if (!id) return { error: "No member selected." };
  const temp = makeTemp();
  const rows = await getDb()
    .update(members)
    .set({ passwordHash: await hashPassword(temp), mustChangePassword: true, failedAttempts: 0, lockedUntil: null })
    .where(and(eq(members.id, id), scope(a)))
    .returning({ id: members.id });
  return rows.length ? { temp } : { error: "You cannot change this member." };
}

/** Erases a member for good, with their posts, comments and photo. Super admin only. */
export async function deleteMember(form: FormData) {
  await requireAdmin(["super_admin"]);
  const id = Number(form.get("id"));
  if (id) {
    const [row] = await getDb().delete(members).where(eq(members.id, id)).returning({ photoUrl: members.photoUrl });
    await deleteBlobs([row?.photoUrl]);
  }
  redirect("/admin/members?done=deleted");
}
