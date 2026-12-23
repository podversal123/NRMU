"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db";
import { endMemberSession, getMember, hashPassword, normMobile, signIn, startMemberSession, verifyPassword } from "@/lib/member-auth";
import { isLang, type Dict } from "@/lib/i18n";
import { tooMany } from "@/lib/rate-limit";
import { refreshPage } from "@/lib/revalidate";
import { saveAvatar } from "@/lib/avatar";
import { deleteBlobs } from "@/lib/blob";

export type LoginState = { error?: keyof Dict; mobile?: string };
export type PasswordState = { error?: keyof Dict; done?: boolean };

const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max);
const langOf = (form: FormData) => (isLang(clean(form.get("lang"), 2)) ? clean(form.get("lang"), 2) : "en");

export async function memberLogin(_prev: LoginState, form: FormData): Promise<LoginState> {
  const lang = langOf(form);
  const mobile = normMobile(clean(form.get("mobile"), 20));
  const password = String(form.get("password") ?? "").slice(0, 200);
  const result = await signIn(mobile, password);
  if ("error" in result) return { error: result.error, mobile };
  await startMemberSession(result.member.id);
  redirect(`/${lang}/member`);
}

export async function memberLogout(form: FormData) {
  await endMemberSession();
  redirect(`/${langOf(form)}`);
}

export async function changePassword(_prev: PasswordState, form: FormData): Promise<PasswordState> {
  const m = await getMember();
  if (!m) redirect(`/${langOf(form)}/member/login`);
  if (await tooMany("mpass-id", String(m.id), 10, 900)) return { error: "memLoginLocked" };

  const current = String(form.get("current") ?? "").slice(0, 200);
  const next = String(form.get("next") ?? "").slice(0, 200);
  const again = String(form.get("again") ?? "").slice(0, 200);
  if (!(await verifyPassword(current, m.passwordHash))) return { error: "memErrCurrent" };
  if (next.length < 8 || next.includes(m.mobile)) return { error: "memErrPassword" };
  if (next !== again) return { error: "memErrPassword2" };

  await getDb().update(schema.members).set({ passwordHash: await hashPassword(next), mustChangePassword: false }).where(eq(schema.members.id, m.id));
  refreshPage(); // the page behind the form (the card, the "choose a new password" notice) must show the new state
  return { done: true };
}

export type ProfileState = { error?: keyof Dict; done?: boolean };

/** A member changes their own photo, name, email, department and designation. Mobile (the login), division and branch stay with the office. */
export async function updateProfile(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const m = await getMember();
  if (!m) redirect(`/${langOf(form)}/member/login`);
  const name = clean(form.get("name"), 120);
  const email = clean(form.get("email"), 160);
  const designation = clean(form.get("designation"), 120);
  if (await tooMany("mprofile", String(m.id), 20, 3600)) return { error: "errLimit" };
  if (name.length < 2) return { error: "errName" };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "errEmail" };
  const departmentId = Number(clean(form.get("department"), 10)) || null;
  const [department] = departmentId ? await getDb().select({ id: schema.departments.id }).from(schema.departments).where(eq(schema.departments.id, departmentId)).limit(1) : [];
  const photo = await saveAvatar(form.get("photo"));
  if (photo.error) return { error: "errGeneric" };
  const photoUrl = photo.url ?? (form.get("removePhoto") === "on" ? null : m.photoUrl);
  await getDb()
    .update(schema.members)
    .set({ name, email: email || null, designation: designation || null, departmentId: department?.id ?? m.departmentId, photoUrl })
    .where(eq(schema.members.id, m.id));
  if (m.photoUrl && m.photoUrl !== photoUrl) await deleteBlobs([m.photoUrl]);
  refreshPage();
  return { done: true };
}
