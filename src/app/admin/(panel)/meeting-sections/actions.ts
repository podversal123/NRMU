"use server";

import { and, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { deleteBlobs, isOwnBlobUrl } from "@/lib/blob";
import { fromIst } from "@/lib/meetings";

const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const guard = () => requireAdmin(["super_admin"]);
const m = schema.meetings;
const BASE = "/admin/meeting-sections";

/** One entry on a public meeting page: a date, a title and whatever there is to show for it. Stored as a public meeting. */
export async function saveEntry(form: FormData) {
  const admin = await guard();
  const db = getDb();
  const typeId = Number(str(form, "typeId", 10));
  const id = Number(str(form, "id", 12)) || null;
  const [kind] = typeId
    ? await db.select({ id: schema.meetingTypes.id }).from(schema.meetingTypes).where(and(eq(schema.meetingTypes.id, typeId), eq(schema.meetingTypes.showPublic, true))).limit(1)
    : [];
  if (!kind) redirect(BASE);

  const titleEn = str(form, "titleEn");
  // no time typed means only the date is shown on the website
  const start = fromIst(`${str(form, "date", 10)}T${str(form, "time", 5) || "00:00"}`);
  if (!titleEn || !start) redirect(`${BASE}?section=${typeId}${id ? `&edit=${id}` : ""}&error=required`);

  const file = (k: string) => (isOwnBlobUrl(str(form, k, 600)) ? str(form, k, 600) : null);
  const [before] = id ? await db.select().from(m).where(and(eq(m.id, id), eq(m.typeId, typeId))).limit(1) : [];
  if (id && !before) redirect(`${BASE}?section=${typeId}`);

  const values = {
    titleEn,
    titleHi: str(form, "titleHi") || null,
    venueEn: str(form, "venueEn") || null,
    agendaEn: str(form, "agendaEn", 5000) || null,
    minutesText: str(form, "minutesText", 20000) || null,
    noticeUrl: file("notice"),
    minutesUrl: file("minutes"),
    startsAt: start!,
    endsAt: before && before.startsAt.getTime() === start!.getTime() ? before.endsAt : new Date(start!.getTime() + 3600000),
    status: start!.getTime() > Date.now() ? "scheduled" : "completed",
    isPublic: true,
    updatedAt: new Date(),
  };
  if (before) {
    await db.update(m).set(values).where(eq(m.id, before.id));
    const old = [before.noticeUrl !== values.noticeUrl && before.noticeUrl, before.minutesUrl !== values.minutesUrl && before.minutesUrl].filter(Boolean) as string[];
    if (old.length) await deleteBlobs(old);
  } else {
    await db.insert(m).values({ ...values, typeId, mode: "in_person", createdBy: admin.id });
  }
  updateTag("meetings");
  redirect(`${BASE}?section=${typeId}&saved=1`);
}

/** Only for entries with nobody invited and no video call; the others are deleted from the Meetings screen. */
export async function deleteEntry(form: FormData) {
  await guard();
  const id = Number(form.get("id"));
  const typeId = Number(form.get("typeId"));
  if (id) {
    const [row] = await getDb()
      .delete(m)
      .where(and(eq(m.id, id), sql`${m.meetEventId} is null and not exists (select 1 from meeting_invitees i where i.meeting_id = ${m.id})`))
      .returning({ minutesUrl: m.minutesUrl, noticeUrl: m.noticeUrl });
    await deleteBlobs([row?.minutesUrl, row?.noticeUrl]);
    updateTag("meetings");
  }
  redirect(`${BASE}?section=${typeId}&deleted=1`);
}
