"use server";

import { and, eq, isNotNull, isNull, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { fromIst } from "@/lib/meetings";
import { timeProblem } from "@/lib/meeting-record";

const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const guard = () => requireAdmin(["super_admin"]);
const m = schema.meetings;

/** A whole number of people, or nothing. */
const headcount = (f: FormData) => {
  const raw = str(f, "headcount", 6);
  const n = Number(raw);
  return raw && Number.isInteger(n) && n >= 0 && n <= 100000 ? n : null;
};

/** The host starts the meeting: the real start time is now. Opens at most an hour early, and only once. */
export async function startMeeting(form: FormData) {
  await guard();
  const id = Number(form.get("id"));
  const [row] = id ? await getDb().select({ startsAt: m.startsAt }).from(m).where(eq(m.id, id)).limit(1) : [];
  if (!row) redirect("/admin/meetings");
  if (Date.now() < row.startsAt.getTime() - 3600 * 1000) redirect(`/admin/meetings/${id}?error=early`);
  await getDb().update(m).set({ actualStart: new Date(), updatedAt: new Date() }).where(and(eq(m.id, id), eq(m.status, "scheduled"), isNull(m.actualStart)));
  redirect(`/admin/meetings/${id}#record-times`);
}

/** The host ends it: the real end time is now, the meeting is completed and the record is saved. */
export async function endMeeting(form: FormData) {
  await guard();
  const id = Number(form.get("id"));
  if (!id) redirect("/admin/meetings");
  await getDb()
    .update(m)
    .set({ actualEnd: new Date(), recordSource: "site", status: "completed", updatedAt: new Date() })
    .where(and(eq(m.id, id), ne(m.status, "cancelled"), isNotNull(m.actualStart), isNull(m.actualEnd)));
  updateTag("meetings");
  redirect(`/admin/meetings/${id}?saved=1#record-times`);
}

/** Times typed in by hand for a meeting that is already in the list (held offline, or to correct the record). */
export async function saveTimes(form: FormData) {
  await guard();
  const id = Number(form.get("id"));
  if (!id) redirect("/admin/meetings");
  const start = fromIst(str(form, "actualStart", 16));
  const end = fromIst(str(form, "actualEnd", 16));
  const problem = timeProblem(start, end);
  if (problem) redirect(`/admin/meetings/${id}?error=rec-${problem}#record-times`);
  await getDb()
    .update(m)
    .set({ actualStart: start, actualEnd: end, headcount: headcount(form), recordSource: "manual", status: "completed", updatedAt: new Date() })
    .where(and(eq(m.id, id), ne(m.status, "cancelled")));
  updateTag("meetings");
  redirect(`/admin/meetings/${id}?saved=1#record-times`);
}

/** A meeting that was held without ever being scheduled on the website. */
export async function addOfflineRecord(form: FormData) {
  const admin = await guard();
  const title = str(form, "titleEn");
  const start = fromIst(str(form, "actualStart", 16));
  const end = fromIst(str(form, "actualEnd", 16));
  const typeId = Number(str(form, "typeId", 10)) || null;
  const venue = str(form, "venueEn");
  const problem = !title || !typeId || !venue ? "required" : timeProblem(start, end);
  if (problem) redirect(`/admin/meetings/records?error=${problem}`);
  const [row] = await getDb()
    .insert(m)
    .values({
      titleEn: title,
      typeId,
      divisionId: Number(str(form, "divisionId", 10)) || null,
      mode: "in_person",
      venueEn: venue,
      startsAt: start!,
      endsAt: end!,
      actualStart: start,
      actualEnd: end,
      headcount: headcount(form),
      minutesText: str(form, "minutesText", 20000) || null,
      recordSource: "manual",
      status: "completed",
      createdBy: admin.id,
    })
    .returning({ id: m.id });
  updateTag("meetings");
  // the meeting's own page takes the names of those present and the minutes file
  redirect(`/admin/meetings/${row.id}?saved=1`);
}
