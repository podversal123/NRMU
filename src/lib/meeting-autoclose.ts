import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

/**
 * Writes the record of online meetings that are over but were never ended with the button. Only meetings with proof
 * that they happened are touched: the host pressed Start, or an invitee joined around the planned time. An in person
 * meeting, or one nobody joined, is left for the record to be typed in. Safe to run any number of times.
 * A meeting is left alone until three hours after its planned end, so one running late is not cut short.
 */
export async function closeFinishedMeetings() {
  await getDb().execute(sql`
    with seen as (
      select m.id,
             coalesce(m.actual_start, greatest(min(i.joined_at), m.starts_at)) as s,
             coalesce(max(i.left_at), m.ends_at) as e
      from meetings m
      left join meeting_invitees i on i.meeting_id = m.id
        and i.joined_at between m.starts_at - interval '1 hour' and m.ends_at + interval '1 hour'
      where m.status = 'scheduled' and m.actual_end is null and m.ends_at < now() - interval '3 hours'
        and (m.actual_start is not null or (m.mode <> 'in_person' and i.id is not null))
      group by m.id
    )
    update meetings m
    set actual_start = seen.s,
        actual_end = least(greatest(seen.e, seen.s + interval '1 minute'), seen.s + interval '12 hours'),
        record_source = 'auto', status = 'completed', updated_at = now()
    from seen where m.id = seen.id and m.actual_end is null`);
}
