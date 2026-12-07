"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import type { I18n } from "@/lib/i18n";
import { readI18n } from "@/lib/i18n-form";
import { deleteBlobs, isOwnBlobUrl } from "@/lib/blob";
import { fromIst, MODES, reminderOffsets, RSVPS } from "@/lib/meetings";
import { createMeet, deleteMeet, googleMeetConfigured, updateMeet } from "@/lib/google-meet";

const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const num = (f: FormData, k: string) => Number(str(f, k, 10)) || null;
const one = <T extends string>(v: string, allowed: readonly { value: T }[], fallback: T) => (allowed.some((a) => a.value === v) ? (v as T) : fallback);
const STATUSES = ["scheduled", "completed", "cancelled"] as const;

/** Meetings, their invitees and recordings are private to the super admin. */
const guard = () => requireAdmin(["super_admin"]);

async function planReminders(meetingId: number) {
  const db = getDb();
  await db.delete(schema.meetingReminders).where(eq(schema.meetingReminders.meetingId, meetingId));
  const offsets = await reminderOffsets();
  if (offsets.length) await db.insert(schema.meetingReminders).values(offsets.map((minutesBefore) => ({ meetingId, minutesBefore })));
}

/**
 * Keeps the Google Calendar event (and its Meet link) in step with the meeting: made for an online or mixed
 * meeting, moved when it changes, removed when the meeting becomes in person or is cancelled. A completed
 * meeting is left as it is. Never throws, so a Google problem cannot lose what was typed. Returns false when
 * Google could not be reached.
 */
async function syncMeet(meetingId: number) {
  if (!googleMeetConfigured()) return true;
  const db = getDb();
  const [m] = await db.select().from(schema.meetings).where(eq(schema.meetings.id, meetingId)).limit(1);
  if (!m) return true;
  try {
    if (m.mode === "in_person" || m.status === "cancelled") {
      if (m.meetEventId) {
        await deleteMeet(m.meetEventId);
        await db.update(schema.meetings).set({ meetLink: null, meetEventId: null }).where(eq(schema.meetings.id, meetingId));
      }
      return true;
    }
    if (m.status === "completed") return true;
    const event = { title: m.titleEn, description: m.agendaEn, startsAt: m.startsAt, endsAt: m.endsAt };
    if (m.meetEventId) {
      await updateMeet(m.meetEventId, event);
    } else {
      const made = await createMeet(event, `nrmu-${meetingId}-${Date.now()}`);
      await db.update(schema.meetings).set({ meetLink: made.meetLink, meetEventId: made.eventId }).where(eq(schema.meetings.id, meetingId));
    }
    return true;
  } catch (e) {
    console.error("Google Meet sync failed", e);
    return false;
  }
}

export async function saveMeeting(form: FormData) {
  const admin = await guard();
  const idRaw = str(form, "id", 12);
  const back = `/admin/meetings/${idRaw || "new"}`;
  const titleEn = str(form, "titleEn");
  const startsAt = fromIst(str(form, "startsAt", 16));
  const endsAt = fromIst(str(form, "endsAt", 16));
  if (!titleEn || !startsAt || !endsAt) redirect(`${back}?error=required`);
  if (endsAt! <= startsAt!) redirect(`${back}?error=time`);
  if (endsAt!.getTime() - startsAt!.getTime() > 12 * 3600 * 1000) redirect(`${back}?error=long`);

  const mode = one(str(form, "mode", 12), MODES, "online");
  // Required so every meeting has what the invitees and the public page need.
  if (!num(form, "typeId")) redirect(`${back}?error=type`);
  if (!str(form, "agendaEn", 5000)) redirect(`${back}?error=agenda`);
  if (mode !== "online" && !str(form, "venueEn")) redirect(`${back}?error=venue`);
  const values = {
    titleEn,
    titleHi: str(form, "titleHi") || null,
    typeId: num(form, "typeId"),
    divisionId: num(form, "divisionId"),
    startsAt: startsAt!,
    endsAt: endsAt!,
    mode,
    venueEn: mode === "online" ? null : str(form, "venueEn") || null,
    venueHi: mode === "online" ? null : str(form, "venueHi") || null,
    agendaEn: str(form, "agendaEn", 5000) || null,
    agendaHi: str(form, "agendaHi", 5000) || null,
    isPublic: form.get("isPublic") === "on",
    noticeUrl: isOwnBlobUrl(str(form, "notice", 600)) ? str(form, "notice", 600) : null,
    updatedAt: new Date(),
  };
  const i18n = readI18n(form, { title: 300, venue: 300, agenda: 5000 });
  if (mode === "online") i18n.venue = {};

  const db = getDb();
  let id = Number(idRaw);
  if (id) {
    const [before] = await db.select({ startsAt: schema.meetings.startsAt, noticeUrl: schema.meetings.noticeUrl }).from(schema.meetings).where(eq(schema.meetings.id, id)).limit(1);
    if (!before) redirect("/admin/meetings");
    // The record form saves the resolutions into the same column, so only these fields are replaced.
    await db.update(schema.meetings).set({ ...values, i18n: mergeI18n(i18n) }).where(eq(schema.meetings.id, id));
    if (before.noticeUrl && before.noticeUrl !== values.noticeUrl) await deleteBlobs([before.noticeUrl]);
    // A new time means every reminder is due again.
    if (before.startsAt.getTime() !== startsAt!.getTime()) await planReminders(id);
  } else {
    const [row] = await db.insert(schema.meetings).values({ ...values, i18n, createdBy: admin.id }).returning({ id: schema.meetings.id });
    id = row.id;
    await planReminders(id);
  }
  // a new meeting can have its invitees ticked on the same form
  const added = idRaw ? 0 : await inviteOfficeBearers(id, form);
  const meetOk = await syncMeet(id);
  updateTag("meetings");
  redirect(`/admin/meetings/${id}?saved=1${added ? `&added=${added}` : ""}${meetOk ? "" : "&meet=failed"}`);
}

export async function deleteMeeting(form: FormData) {
  await guard();
  const id = Number(form.get("id"));
  if (id) {
    const [row] = await getDb().delete(schema.meetings).where(eq(schema.meetings.id, id)).returning({ minutesUrl: schema.meetings.minutesUrl, noticeUrl: schema.meetings.noticeUrl, meetEventId: schema.meetings.meetEventId });
    await deleteBlobs([row?.minutesUrl, row?.noticeUrl]);
    if (row?.meetEventId && googleMeetConfigured()) await deleteMeet(row.meetEventId).catch((e) => console.error("Google Meet delete failed", e));
    updateTag("meetings");
  }
  redirect("/admin/meetings?deleted=1");
}

/** Minutes, the recording link, private notes and the outcome of the meeting. */
export async function saveRecord(form: FormData) {
  await guard();
  const id = Number(form.get("id"));
  if (!id) redirect("/admin/meetings");
  const db = getDb();
  const [before] = await db.select({ minutesUrl: schema.meetings.minutesUrl }).from(schema.meetings).where(eq(schema.meetings.id, id)).limit(1);
  if (!before) redirect("/admin/meetings");

  const minutesUrl = str(form, "minutes", 600) || null;
  const status = STATUSES.find((s) => s === str(form, "status", 12)) ?? "scheduled";
  await db
    .update(schema.meetings)
    .set({
      minutesUrl,
      minutesText: str(form, "minutesText", 20000) || null,
      resolutionsEn: str(form, "resolutionsEn", 10000) || null,
      resolutionsHi: str(form, "resolutionsHi", 10000) || null,
      i18n: mergeI18n(readI18n(form, { resolutions: 10000 })),
      recordingUrl: str(form, "recordingUrl", 600) || null,
      notes: str(form, "notes", 5000) || null,
      status,
      updatedAt: new Date(),
    })
    .where(eq(schema.meetings.id, id));
  if (before.minutesUrl && before.minutesUrl !== minutesUrl) await deleteBlobs([before.minutesUrl]);
  // Cancelling removes the Google event and its link; scheduling the meeting again makes a new one.
  const meetOk = await syncMeet(id);
  updateTag("meetings");
  redirect(`/admin/meetings/${id}?saved=1${meetOk ? "" : "&meet=failed"}#record`);
}

/** Replaces the given fields of a meeting's `i18n` and keeps the others. */
const mergeI18n = (part: I18n) => sql`${schema.meetings.i18n} || ${JSON.stringify(part)}::jsonb`;

const cleanMobile = (v: string) => {
  const d = v.replace(/[^\d+]/g, "");
  return d.replace(/\D/g, "").length >= 10 ? d.slice(0, 16) : "";
};

/** One person per line: "Name, mobile, email". Mobile and email are optional. */
export async function addInvitees(form: FormData) {
  await guard();
  const meetingId = Number(form.get("meetingId"));
  if (!meetingId) redirect("/admin/meetings");
  const db = getDb();
  const existing = await db.select({ name: schema.meetingInvitees.name, mobile: schema.meetingInvitees.mobile }).from(schema.meetingInvitees).where(eq(schema.meetingInvitees.meetingId, meetingId));
  const seen = new Set(existing.map((e) => (e.mobile ? `m:${cleanMobile(e.mobile)}` : `n:${e.name.toLowerCase()}`)));

  const rows: (typeof schema.meetingInvitees.$inferInsert)[] = [];
  for (const line of String(form.get("people") ?? "").split(/\r?\n/).slice(0, 300)) {
    const parts = line.split(/[,\t]/).map((p) => p.trim());
    const name = (parts[0] ?? "").slice(0, 120);
    if (!name) continue;
    const mobile = cleanMobile(parts[1] ?? "");
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parts[2] ?? "") ? parts[2].toLowerCase().slice(0, 160) : null;
    const key = mobile ? `m:${mobile}` : `n:${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ meetingId, name, mobile: mobile || null, email });
  }
  if (rows.length) await db.insert(schema.meetingInvitees).values(rows);
  redirect(`/admin/meetings/${meetingId}?added=${rows.length}#people`);
}

/** Adds the ticked office bearers to a meeting, leaving out anyone who is already in the list. Returns how many were added. */
async function inviteOfficeBearers(meetingId: number, form: FormData) {
  const ids = [...new Set(form.getAll("ob").map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 2000);
  if (!ids.length) return 0;
  const db = getDb();
  const people = await db
    .select({ id: schema.officeBearers.id, name: schema.officeBearers.nameEn, phone: schema.officeBearers.phone, designation: schema.designations.nameEn })
    .from(schema.officeBearers)
    .leftJoin(schema.designations, eq(schema.designations.id, schema.officeBearers.designationId))
    .where(and(eq(schema.officeBearers.active, true), inArray(schema.officeBearers.id, ids)));
  const have = await db.select({ id: schema.meetingInvitees.officeBearerId, name: schema.meetingInvitees.name, mobile: schema.meetingInvitees.mobile }).from(schema.meetingInvitees).where(eq(schema.meetingInvitees.meetingId, meetingId));
  const seenId = new Set(have.map((h) => h.id));
  // one person can hold two posts: the same name with the same mobile is invited once
  const person = (name: string, mobile: string | null) => (mobile ? `${name.trim().toLowerCase()}|${mobile}` : null);
  const seen = new Set(have.map((h) => person(h.name, h.mobile)));
  const rows: (typeof schema.meetingInvitees.$inferInsert)[] = [];
  for (const p of people) {
    const mobile = p.phone ? cleanMobile(p.phone) || null : null;
    const key = person(p.name, mobile);
    if (seenId.has(p.id) || (key && seen.has(key))) continue;
    if (key) seen.add(key);
    rows.push({ meetingId, officeBearerId: p.id, name: p.name, designation: p.designation, mobile });
  }
  if (rows.length) await db.insert(schema.meetingInvitees).values(rows);
  return rows.length;
}

export async function addOfficeBearers(form: FormData) {
  await guard();
  const meetingId = Number(form.get("meetingId"));
  if (!meetingId) redirect("/admin/meetings");
  const added = await inviteOfficeBearers(meetingId, form);
  redirect(`/admin/meetings/${meetingId}?added=${added}#people`);
}

/**
 * Saves the replies and attendance changed on the screen. A row the admin did not touch is left alone, so a page opened
 * before people joined cannot wipe out their "joined" mark.
 */
export async function saveAttendance(form: FormData) {
  await guard();
  const meetingId = Number(form.get("meetingId"));
  if (!meetingId) redirect("/admin/meetings");
  const db = getDb();
  const ids = form.getAll("ids").map(Number).filter(Boolean);
  for (const id of ids) {
    const rsvp = one(str(form, `rsvp_${id}`, 10), RSVPS, "pending");
    const attended = form.get(`attended_${id}`) === "on";
    if (`${rsvp}|${attended}` === str(form, `was_${id}`, 20)) continue;
    await db
      .update(schema.meetingInvitees)
      .set({ rsvp, attended, joinedAt: attended ? sql`coalesce(${schema.meetingInvitees.joinedAt}, now())` : null })
      .where(and(eq(schema.meetingInvitees.id, id), eq(schema.meetingInvitees.meetingId, meetingId)));
  }
  redirect(`/admin/meetings/${meetingId}?saved=1#people`);
}

export async function removeInvitees(form: FormData) {
  await guard();
  const meetingId = Number(form.get("meetingId"));
  const ids = form.getAll("remove").map(Number).filter(Boolean);
  if (meetingId && ids.length) await getDb().delete(schema.meetingInvitees).where(and(eq(schema.meetingInvitees.meetingId, meetingId), inArray(schema.meetingInvitees.id, ids)));
  redirect(`/admin/meetings/${meetingId}#people`);
}
