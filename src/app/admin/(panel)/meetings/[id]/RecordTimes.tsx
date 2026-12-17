import { fmtTime, fmtWhen, toIst } from "@/lib/meetings";
import { duration, SOURCE_LABEL } from "@/lib/meeting-record";
import { SubmitButton } from "../../../SubmitButton";
import { Card, Field, inputCls } from "../../../ui";
import { endMeeting, saveTimes, startMeeting } from "../record-actions";

type Meeting = { id: number; mode: string; status: string; startsAt: Date; endsAt: Date; actualStart: Date | null; actualEnd: Date | null; recordSource: string | null; headcount: number | null };

/** The record of when the meeting was really held: Start and End for the host, or the times typed in. */
export default function RecordTimes({ m, attended, now }: { m: Meeting; attended: number; now: Date }) {
  if (m.status === "cancelled") return null;
  const running = Boolean(m.actualStart && !m.actualEnd);
  const done = Boolean(m.actualStart && m.actualEnd);
  const canStart = !m.actualStart && m.status === "scheduled" && now.getTime() >= m.startsAt.getTime() - 3600000;
  const over = m.status === "completed" || now > m.endsAt;
  // by hand: always for a meeting held in a room, and for any meeting once it is over
  const byHand = !running && (done || over || m.mode === "in_person");
  const fact = (label: string, value: string) => (
    <div><dt className="text-sm text-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>
  );
  // a time not yet reached would be refused, so the planned time is only offered once it has passed
  const planned = (d: Date) => (d <= now ? toIst(d) : "");
  const fields = (
    <form action={saveTimes} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
      <input type="hidden" name="id" value={m.id} />
      <Field label="Started (India time) *"><input type="datetime-local" name="actualStart" required defaultValue={m.actualStart ? toIst(m.actualStart) : planned(m.startsAt)} className={inputCls} /></Field>
      <Field label="Ended (India time) *"><input type="datetime-local" name="actualEnd" required defaultValue={m.actualEnd ? toIst(m.actualEnd) : planned(m.endsAt)} className={inputCls} /></Field>
      <Field label="People present" hint="Leave empty if ticked by name in the list."><input type="number" name="headcount" min={0} max={100000} defaultValue={m.headcount ?? ""} className={inputCls} /></Field>
      <div className="sm:col-span-3"><SubmitButton className="btn-primary px-6 py-2.5">Save the record</SubmitButton></div>
    </form>
  );

  return (
    <Card className="mb-8">
      <h2 id="record-times" className="scroll-mt-6 font-display text-2xl font-bold">Meeting record</h2>
      {done && (
        <dl className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-5">
          {fact("Started", fmtWhen(m.actualStart!))}
          {fact("Ended", fmtWhen(m.actualEnd!))}
          {fact("Duration", duration(m.actualStart!, m.actualEnd!))}
          {fact("People present", String(m.headcount ?? attended))}
          {fact("Recorded by", SOURCE_LABEL[m.recordSource ?? ""] ?? "-")}
        </dl>
      )}
      {running && (
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <p className="font-semibold text-brand">Running. Started at {fmtTime(m.actualStart!)}.</p>
          <form action={endMeeting}>
            <input type="hidden" name="id" value={m.id} />
            <SubmitButton className="btn-primary min-h-12 px-8 text-lg">End meeting</SubmitButton>
          </form>
        </div>
      )}
      {canStart && (
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <form action={startMeeting}>
            <input type="hidden" name="id" value={m.id} />
            <SubmitButton className="btn-primary min-h-12 px-8 text-lg">Start meeting</SubmitButton>
          </form>
          <p className="text-sm text-muted">Press this when the meeting begins and End meeting when it is over. The times and duration are saved by themselves.</p>
        </div>
      )}
      {!done && !running && !canStart && !byHand && <p className="mt-2 text-muted">The Start meeting button appears here an hour before the meeting.</p>}
      {byHand && done && (
        <details className="mt-5">
          <summary className="cursor-pointer py-2 font-semibold text-brand">Correct the times</summary>
          {fields}
        </details>
      )}
      {byHand && !done && (
        <>
          <p className="mt-4 text-sm font-semibold">Held offline, or Start was not pressed? Type the times here.</p>
          {fields}
        </>
      )}
    </Card>
  );
}
