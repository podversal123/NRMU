import "server-only";
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { agoraAppId, channelFor, createCallToken, inviteeUid, videoConfigured } from "./agora";
import type { Lang } from "./i18n";
import { limited } from "./rate-limit";
import { callNames, meetingState } from "./meetings";
import { pick } from "./queries";

/* Meetings for the mobile app, by the same rules as the invitation page and the call page of the website. */

const OPENS_BEFORE_MS = 15 * 60 * 1000;

export type Invited = { invitee: typeof schema.meetingInvitees.$inferSelect; meeting: typeof schema.meetings.$inferSelect };

const invited = () =>
  getDb()
    .select({ invitee: schema.meetingInvitees, meeting: schema.meetings })
    .from(schema.meetingInvitees)
    .innerJoin(schema.meetings, eq(schema.meetings.id, schema.meetingInvitees.meetingId));

/** Every meeting that has this mobile number in its invitation list, latest first. */
export async function invitationsFor(mobile: string): Promise<Invited[]> {
  const rows = await invited()
    .where(sql`right(regexp_replace(coalesce(${schema.meetingInvitees.mobile}, ''), '[^0-9]', '', 'g'), 10) = ${mobile}`)
    .orderBy(sql`${schema.meetings.startsAt} desc`, schema.meetingInvitees.id);
  return rows.filter((r, i) => rows.findIndex((x) => x.meeting.id === r.meeting.id) === i);
}

export async function invitationByToken(token: string): Promise<Invited | null> {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const [row] = await invited().where(eq(schema.meetingInvitees.joinToken, token)).limit(1);
  return row ?? null;
}

export function meetingView({ invitee, meeting: m }: Invited, lang: Lang) {
  const now = new Date();
  const state = meetingState(m, now);
  const closed = state === "cancelled" || state === "completed" || state === "ended";
  const online = !closed && m.mode !== "in_person" && (Boolean(m.meetLink) || videoConfigured());
  const opensAt = new Date(m.startsAt.getTime() - OPENS_BEFORE_MS);
  return {
    id: m.id,
    title: pick(lang, m.titleEn, m.titleHi, m.i18n?.title),
    startsAt: m.startsAt.toISOString(),
    endsAt: m.endsAt.toISOString(),
    mode: m.mode,
    state,
    venue: m.mode === "online" ? "" : pick(lang, m.venueEn, m.venueHi, m.i18n?.venue),
    agenda: pick(lang, m.agendaEn, m.agendaHi, m.i18n?.agenda).split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
    invitedName: invitee.name,
    rsvp: invitee.rsvp,
    canAnswer: m.status === "scheduled" && m.endsAt > now,
    online,
    joinOpensAt: online ? opensAt.toISOString() : null,
    canJoin: online && now >= opensAt,
  };
}

export async function answer({ invitee, meeting }: Invited, rsvp: unknown) {
  if (rsvp !== "yes" && rsvp !== "maybe" && rsvp !== "no") return "badAnswer" as const;
  if (meeting.status !== "scheduled" || meeting.endsAt <= new Date()) return "closed" as const;
  if (await limited("rsvp", { perAddress: 600, perSecret: { id: invitee.joinToken, max: 30 }, windowSeconds: 600 })) return "errLimit" as const;
  await getDb().update(schema.meetingInvitees).set({ rsvp }).where(eq(schema.meetingInvitees.id, invitee.id));
  return null;
}

/** What the app needs to open the call: a Google Meet link, or the settings for the built-in video call. */
export async function join(row: Invited, lang: Lang) {
  const { invitee, meeting: m } = row;
  if (!meetingView(row, lang).canJoin) return { error: "notOpen" } as const;
  if (await limited("call", { perAddress: 600, perSecret: { id: invitee.joinToken, max: 12 }, windowSeconds: 600 })) return { error: "errLimit" } as const;
  if (m.meetLink) {
    // Google Meet cannot tell us who came in, so pressing Join is what marks the invitee as attended.
    await getDb().execute(sql`update meeting_invitees set attended = true, joined_at = coalesce(joined_at, now()), left_at = null where id = ${invitee.id}`);
    return { type: "google_meet", url: m.meetLink } as const;
  }
  return {
    type: "agora",
    appId: agoraAppId(),
    channel: channelFor(m.id),
    token: createCallToken({ meetingId: m.id, uid: inviteeUid(invitee.id), endsAt: m.endsAt }),
    uid: inviteeUid(invitee.id),
    names: await callNames(m.id),
    // send to POST /api/meet/presence with event "joined" / "left" so attendance is recorded
    presenceToken: invitee.joinToken,
  } as const;
}
