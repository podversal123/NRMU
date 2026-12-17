"use server";

import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db";
import { isLang } from "@/lib/i18n";
import { limited } from "@/lib/rate-limit";
import { lastTen, meetCookie } from "@/lib/meetings";

const TOKEN = /^[0-9a-f]{64}$/;
const ANSWERS = ["yes", "maybe", "no"] as const;

/**
 * The one link everybody gets: a person types the mobile number they were invited on. If it is in this meeting's
 * list they go on to their own page (where they answer and join); anyone else, and anyone taken off the list, is
 * turned away. Only this meeting is affected.
 */
export async function enterMeeting(form: FormData) {
  const lang = String(form.get("lang") ?? "");
  const share = String(form.get("token") ?? "");
  if (!isLang(lang) || !TOKEN.test(share)) redirect("/");
  const back = `/${lang}/meet/${share}`;
  // A whole hall may share one internet address, so the per-address limit is high; guessing numbers against one link is slowed per link.
  if (await limited("meetgate", { perAddress: 900, perSecret: { id: share, max: 400 }, windowSeconds: 600 })) redirect(`${back}?e=busy`);

  const mobile = lastTen(String(form.get("mobile") ?? ""));
  if (mobile.length < 10) redirect(`${back}?e=number`);

  const db = getDb();
  const [meeting] = await db.select({ id: schema.meetings.id, endsAt: schema.meetings.endsAt }).from(schema.meetings).where(eq(schema.meetings.shareToken, share)).limit(1);
  if (!meeting) redirect(back);
  const people = await db.select({ token: schema.meetingInvitees.joinToken, mobile: schema.meetingInvitees.mobile }).from(schema.meetingInvitees).where(eq(schema.meetingInvitees.meetingId, meeting.id));
  const me = people.find((p) => lastTen(p.mobile) === mobile);
  if (!me) redirect(`${back}?e=no`);

  // remembered in this browser until two days after the meeting, so the same link opens straight to the person's page
  const keep = Math.max(3600, Math.min(60 * 60 * 24 * 60, Math.floor((meeting.endsAt.getTime() - Date.now()) / 1000) + 2 * 86400));
  (await cookies()).set(meetCookie(meeting.id), me.token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: keep });
  redirect(`/${lang}/meet/${me.token}`);
}

/** An invitee answers from their own link. The link itself is the proof of who they are. */
export async function answerInvitation(form: FormData) {
  const lang = String(form.get("lang") ?? "");
  const token = String(form.get("token") ?? "");
  const answer = ANSWERS.find((a) => a === String(form.get("answer") ?? ""));
  if (!isLang(lang) || !TOKEN.test(token)) redirect("/");
  if (!answer || (await limited("rsvp", { perAddress: 600, perSecret: { id: token, max: 30 }, windowSeconds: 600 }))) redirect(`/${lang}/meet/${token}`);

  const db = getDb();
  const [mine] = await db.select({ meetingId: schema.meetingInvitees.meetingId }).from(schema.meetingInvitees).where(eq(schema.meetingInvitees.joinToken, token)).limit(1);
  if (mine) {
    // Only for a meeting that is still to come (or on now) and not cancelled.
    const [open] = await db
      .select({ id: schema.meetings.id })
      .from(schema.meetings)
      .where(and(eq(schema.meetings.id, mine.meetingId), eq(schema.meetings.status, "scheduled"), gt(schema.meetings.endsAt, new Date())))
      .limit(1);
    if (open) await db.update(schema.meetingInvitees).set({ rsvp: answer }).where(eq(schema.meetingInvitees.joinToken, token));
  }
  redirect(`/${lang}/meet/${token}?saved=1`);
}
