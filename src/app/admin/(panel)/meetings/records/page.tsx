import Dropdown from "@/components/Dropdown";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { fmtDay, fmtTime, modeLabel } from "@/lib/meetings";
import { closeFinishedMeetings } from "@/lib/meeting-autoclose";
import { duration, SOURCE_LABEL } from "@/lib/meeting-record";
import { SubmitButton } from "../../../SubmitButton";
import { Card, Field, Notice, PageTitle, inputCls, td, th } from "../../../ui";
import { addOfflineRecord } from "../record-actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Meeting records" };

const ERRORS: Record<string, string> = {
  required: "Title, kind of meeting, venue, start and end are required.",
  time: "The meeting must end after it starts.",
  long: "A meeting can be at most 12 hours long.",
  future: "A record is for a meeting already held, so the end time cannot be in the future.",
};

type Row = { id: number; title_en: string; type_en: string | null; division_en: string | null; mode: string; s_ms: string; as_ms: string | null; ae_ms: string | null; record_source: string | null; present: number };

export default async function MeetingRecords({ searchParams }: { searchParams: Promise<{ year?: string; error?: string }> }) {
  await requireAdmin(["super_admin"]);
  const sp = await searchParams;
  await closeFinishedMeetings();
  const db = getDb();
  const year = /^20\d\d$/.test(sp.year ?? "") ? Number(sp.year) : null;
  const held = sql`m.status <> 'cancelled' and (m.status = 'completed' or m.actual_start is not null)`;
  const when = sql`coalesce(m.actual_start, m.starts_at) at time zone 'Asia/Kolkata'`;

  const [res, years, types, divisions] = await Promise.all([
    db.execute(sql`
      select m.id, m.title_en, t.name_en as type_en, d.name_en as division_en, m.mode, m.record_source,
             (extract(epoch from m.starts_at) * 1000)::bigint as s_ms,
             (extract(epoch from m.actual_start) * 1000)::bigint as as_ms, (extract(epoch from m.actual_end) * 1000)::bigint as ae_ms,
             coalesce(m.headcount, (select count(*)::int from meeting_invitees i where i.meeting_id = m.id and i.attended)) as present
      from meetings m
      left join meeting_types t on t.id = m.type_id
      left join divisions d on d.id = m.division_id
      where ${held} ${year ? sql`and extract(year from ${when}) = ${year}` : sql``}
      order by coalesce(m.actual_start, m.starts_at) desc limit 1000`),
    db.execute(sql`select distinct extract(year from ${when})::int as y from meetings m where ${held} order by 1 desc`),
    db.select().from(schema.meetingTypes).where(eq(schema.meetingTypes.active, true)).orderBy(sql`(${schema.meetingTypes.nameEn} = 'Other')`, asc(schema.meetingTypes.sort), asc(schema.meetingTypes.id)), // "Other" always comes last
    db.select().from(schema.divisions).orderBy(asc(schema.divisions.sort)),
  ]);
  const list = <T,>(r: unknown) => ((r as { rows?: T[] }).rows ?? (r as T[])) as T[];
  const rows = list<Row>(res);
  const total = rows.reduce((n, r) => n + (r.as_ms && r.ae_ms ? Number(r.ae_ms) - Number(r.as_ms) : 0), 0);
  const pill = (active: boolean) => `rounded-full border-2 px-4 py-2 text-sm font-semibold ${active ? "border-ink bg-ink text-light" : "border-line hover:border-ink"}`;

  return (
    <>
      <PageTitle title="Meeting records" sub="Every meeting that has been held, with when it started, when it ended and how long it took." action={<Link href="/admin/meetings" className="inline-block py-2 text-sm font-semibold text-brand">← All meetings</Link>} />
      {sp.error && <Notice kind="err">{ERRORS[sp.error] ?? "Please check the form."}</Notice>}

      <details open={Boolean(sp.error)} className="mb-6">
        <summary className="btn-primary inline-flex min-h-11 cursor-pointer list-none items-center px-6">+ Record an offline meeting</summary>
        <Card className="mt-4">
          <form action={addOfflineRecord} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Title *"><input name="titleEn" required maxLength={300} className={inputCls} /></Field>
            <Field label="Venue *"><input name="venueEn" required maxLength={300} className={inputCls} /></Field>
            <Field label="Kind of meeting *">
              <Dropdown name="typeId" required defaultValue="" className={inputCls}>
                <option value="">Choose…</option>
                {types.map((t) => <option key={t.id} value={t.id}>{t.nameEn}</option>)}
              </Dropdown>
            </Field>
            <Field label="Who was it for">
              <Dropdown name="divisionId" defaultValue="" className={inputCls}>
                <option value="">Whole union</option>
                {divisions.map((d) => <option key={d.id} value={d.id}>{d.nameEn}</option>)}
              </Dropdown>
            </Field>
            <Field label="Started (India time) *"><input type="datetime-local" name="actualStart" required className={inputCls} /></Field>
            <Field label="Ended (India time) *"><input type="datetime-local" name="actualEnd" required className={inputCls} /></Field>
            <Field label="People present"><input type="number" name="headcount" min={0} max={100000} className={inputCls} /></Field>
            <Field label="Notes of the meeting" className="sm:col-span-2"><textarea name="minutesText" rows={4} className={inputCls} /></Field>
            <div className="sm:col-span-2"><SubmitButton className="btn-primary px-6 py-3">Save record</SubmitButton></div>
          </form>
        </Card>
      </details>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Year" className="flex flex-wrap gap-2">
          <Link href="/admin/meetings/records" className={pill(!year)}>All years</Link>
          {list<{ y: number }>(years).map(({ y }) => <Link key={y} href={`/admin/meetings/records?year=${y}`} className={pill(year === y)}>{y}</Link>)}
        </nav>
        <p className="text-sm font-semibold text-muted">{rows.length} {rows.length === 1 ? "meeting" : "meetings"}{total ? ` · ${duration(new Date(0), new Date(total))} in all` : ""}</p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-[0.95rem]">
          <thead className="border-b-2 border-brand bg-white">
            <tr><th className={th}>Date</th><th className={th}>Meeting</th><th className={th}>For</th><th className={th}>Started</th><th className={th}>Ended</th><th className={th}>Duration</th><th className={th}>Present</th><th className={th}>Recorded by</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => {
              const s = r.as_ms ? new Date(Number(r.as_ms)) : null;
              const e = r.ae_ms ? new Date(Number(r.ae_ms)) : null;
              return (
                <tr key={r.id} className="hover:bg-paper">
                  <td className={`${td} whitespace-nowrap font-semibold`}>{fmtDay(s ?? new Date(Number(r.s_ms)))}</td>
                  <td className={td}>
                    <Link href={`/admin/meetings/${r.id}`} className="font-semibold hover:text-brand">{r.title_en}</Link>
                    <p className="text-sm text-muted">{[r.type_en, modeLabel(r.mode)].filter(Boolean).join(" · ")}</p>
                  </td>
                  <td className={td}>{r.division_en ?? "Whole union"}</td>
                  <td className={`${td} whitespace-nowrap`}>{s ? fmtTime(s) : "-"}</td>
                  <td className={`${td} whitespace-nowrap`}>{e ? fmtTime(e) : s ? "Running" : "-"}</td>
                  <td className={`${td} whitespace-nowrap font-semibold`}>{s && e ? duration(s, e) : "-"}</td>
                  <td className={td}>{r.present}</td>
                  <td className={`${td} text-sm`}>{s && e ? SOURCE_LABEL[r.record_source ?? ""] ?? "-" : <Link href={`/admin/meetings/${r.id}#record-times`} className="font-semibold text-brand underline">{s ? "Open" : "Add times"}</Link>}</td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={8} className="px-4 py-10 text-center text-muted">No meeting has been recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
