import Dropdown from "@/components/Dropdown";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { videoConfigured } from "@/lib/agora";
import { googleMeetConfigured } from "@/lib/google-meet";
import { fmtTime, fmtWhen, meetingState, MODES, relative, RSVPS, toIst } from "@/lib/meetings";
import UploadField from "../../../UploadField";
import OtherLanguages from "../../../OtherLanguages";
import { DeleteButton, SubmitButton } from "../../../SubmitButton";
import { Card, Field, Notice, PageTitle, inputCls, td, th } from "../../../ui";
import { closeFinishedMeetings } from "@/lib/meeting-autoclose";
import RecordTimes from "./RecordTimes";
import { CopyText, InvitePanel } from "./InviteeLinks";
import PeoplePicker from "../PeoplePicker";
import ExtraPeople from "../ExtraPeople";
import { MEET_LIMIT } from "../limits";
import { pickerData } from "../people";
import { addInvitees, addOfficeBearers, deleteMeeting, removeInvitees, saveMeeting, saveRecord } from "../actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Meeting" };

const ERRORS: Record<string, string> = {
  required: "Title, start time and end time are required.",
  time: "The meeting must end after it starts.",
  long: "A meeting can be at most 12 hours long. For a longer event, schedule it in parts.",
  type: "Choose the kind of meeting (for example Standing Committee).",
  agenda: "The agenda is required. Write at least one point.",
  venue: "A venue is required when the meeting is in person or both.",
  early: "The meeting can be started at most an hour before its time.",
  "rec-required": "Enter both the start and the end time of the meeting.",
  "rec-time": "The meeting must end after it starts.",
  "rec-long": "A meeting can be at most 12 hours long.",
  "rec-future": "The end time cannot be in the future. Use Start meeting and End meeting while it is running.",
};

export default async function EditMeeting({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin(["super_admin"]);
  const { id } = await params;
  const sp = await searchParams;
  const isNew = id === "new";
  if (!isNew && !/^\d+$/.test(id)) notFound();
  await closeFinishedMeetings();
  const db = getDb();
  const [m] = isNew ? [] : await db.select().from(schema.meetings).where(eq(schema.meetings.id, Number(id))).limit(1);
  if (!isNew && !m) notFound();

  const [types, divisions, invitees, picker] = await Promise.all([
    db.select().from(schema.meetingTypes).where(eq(schema.meetingTypes.active, true)).orderBy(sql`(${schema.meetingTypes.nameEn} = 'Other')`, asc(schema.meetingTypes.sort), asc(schema.meetingTypes.id)), // "Other" always comes last
    db.select().from(schema.divisions).orderBy(asc(schema.divisions.sort)),
    isNew ? [] : db.select().from(schema.meetingInvitees).where(eq(schema.meetingInvitees.meetingId, Number(id))).orderBy(asc(schema.meetingInvitees.id)),
    pickerData(),
  ]);
  const now = new Date();
  const state = m ? meetingState(m, now) : null;
  const hasRecord = Boolean(m && (m.minutesUrl || m.minutesText || m.recordingUrl || m.resolutionsEn || m.resolutionsHi || m.actualStart || invitees.some((i) => i.attended)));
  const count = { yes: invitees.filter((i) => i.rsvp === "yes").length, attended: invitees.filter((i) => i.attended).length };
  // A new meeting starts at the next full hour and runs for an hour.
  const nextHour = new Date(Math.ceil(now.getTime() / 3600000) * 3600000);
  // each person gets a link in Hindi when the meeting has a Hindi title, otherwise in English
  const linkLang = m?.titleHi ? "hi" : "en";
  const whenText = m ? fmtWhen(m.startsAt) + " (IST, UTC+5:30)" : "";

  // who came is known from the Join button, so it is shown from the start of an online or mixed meeting
  const showAttendance = Boolean(m) && m!.mode !== "in_person" && now.getTime() >= m!.startsAt.getTime();
  // from the end time on, the minutes are the main thing to fill in
  const over = state === "ended" || state === "completed";
  const meet = m?.meetLink ?? null;
  const open = Boolean(m) && m!.mode !== "in_person" && m!.status === "scheduled" && now.getTime() <= m!.endsAt.getTime() + 3600000;
  // a Google Meet can be opened at any time; the built-in call only from an hour before
  const canHost = open && (Boolean(meet) || (videoConfigured() && now.getTime() >= m!.startsAt.getTime() - 3600000));
  const statusText = !m ? "" : state === "live" ? "Live now" : state === "upcoming" ? `Starts ${relative(m.startsAt, now)}` : state === "cancelled" ? "Cancelled" : state === "completed" ? "Completed" : "Time is over. Fill in the meeting record below.";
  const section = "font-display text-2xl font-bold sm:col-span-2";
  const step = "mb-3 mt-10 flex items-center gap-3 font-display text-2xl font-bold";
  const stepNo = "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-base text-light";

  return (
    <>
      <PageTitle
        title={isNew ? "Schedule a meeting" : m.titleEn}
        sub={m ? fmtWhen(m.startsAt) : undefined}
        action={<Link href="/admin/meetings" className="inline-block py-2 text-sm font-semibold text-brand">← All meetings</Link>}
      />
      {sp.saved && <Notice>Saved.</Notice>}
      {sp.added && <Notice>{Number(sp.added) ? `${sp.added} ${Number(sp.added) === 1 ? "person" : "people"} added.` : "Nobody new to add. They are already in the list."}</Notice>}
      {sp.meet === "failed" && <Notice kind="err">The meeting is saved, but Google Meet could not be reached, so there is no Meet link yet. Press Save changes to try again.</Notice>}
      {sp.error && <Notice kind="err">{ERRORS[sp.error] ?? "Please check the form."}</Notice>}

      {m && (
        <section aria-label="Meeting status" className={`mb-8 border-2 bg-white p-5 sm:p-6 ${state === "live" ? "border-brand" : "border-line"}`}>
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <p className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${state === "live" ? "bg-brand text-white" : "bg-soft/60 text-ink"}`}>{statusText}</p>
              <p className="mt-2 text-muted">
                {invitees.length ? `${invitees.length} invited · ${count.yes} coming · ${count.attended} joined` : "Nobody is invited yet. Add people in step 2."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {canHost && (
                <a href={meet ?? `/admin/meetings/${m.id}/room`} {...(meet ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="btn-primary inline-flex min-h-14 items-center px-8 text-lg">
                  {meet ? "▶ Join Google Meet" : "▶ Join video call"}
                </a>
              )}
              <form action={deleteMeeting}>
                <input type="hidden" name="id" value={m.id} />
                <DeleteButton
                  label="Delete meeting"
                  confirmText={hasRecord ? "This meeting has minutes, a recording link or attendance. Deleting it removes all of that permanently. Delete it anyway?" : "Delete this meeting and its invitee list permanently?"}
                />
              </form>
            </div>
          </div>
          {m.mode !== "in_person" && meet && (
            <div className="mt-4 flex flex-wrap items-center gap-3 border-2 border-ink bg-paper p-4">
              <span className="font-bold">Google Meet link:</span>
              <a href={meet} target="_blank" rel="noopener noreferrer" className="break-all text-lg font-semibold text-brand underline underline-offset-4">{meet}</a>
              <CopyText text={meet} />
            </div>
          )}
          {m.mode !== "in_person" && (
            <p className="mt-4 text-sm text-muted">
              {meet
                ? m.status !== "scheduled"
                  ? "The meeting is not scheduled any more."
                  : "Send each invitee their own link from step 2: their Join button appears 15 minutes before the start and attendance is marked by it. Open the Meet with the Google account that owns it, and press Admit when people ask to join."
                : googleMeetConfigured()
                  ? "No Google Meet link yet. Press Save changes to try again."
                  : !videoConfigured()
                    ? "Google Meet is not set up on this site yet, so there is no call."
                    : m.status !== "scheduled"
                      ? "The call is closed because the meeting is not scheduled any more."
                      : canHost
                        ? "Press Join video call to start. Invitees can come in from 15 minutes before the start, using their own link. The call is not recorded by the site."
                        : "The Join video call button appears here an hour before the meeting starts. Invitees can join from 15 minutes before the start, using their own link."}
            </p>
          )}
          <nav aria-label="Steps" className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4 text-sm font-semibold">
            <a href="#details" className="rounded-full border-2 border-line px-4 py-2 hover:border-ink">1. Details</a>
            <a href="#people" className="rounded-full border-2 border-line px-4 py-2 hover:border-ink">2. Invitees</a>
            <a href="#record" className="rounded-full border-2 border-line px-4 py-2 hover:border-ink">3. After the meeting</a>
          </nav>
        </section>
      )}

      {m && <RecordTimes m={m} attended={count.attended} now={now} />}

      <h2 id="details" className={step}>
        {!isNew && <span className={stepNo}>1</span>} Meeting details
      </h2>
      <form action={saveMeeting}>
        <input type="hidden" name="id" value={isNew ? "" : id} />
        <Card className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <h3 className={section}>What is it</h3>
          <Field label="Title (English) *"><input name="titleEn" required maxLength={300} defaultValue={m?.titleEn} className={inputCls} /></Field>
          <Field label="Title (Hindi)"><input name="titleHi" defaultValue={m?.titleHi ?? ""} className={inputCls} /></Field>
          <Field label="Kind of meeting *">
            <Dropdown name="typeId" required defaultValue={m?.typeId ?? ""} className={inputCls}>
              <option value="">Choose…</option>
              {types.map((t) => <option key={t.id} value={t.id}>{t.nameEn}</option>)}
            </Dropdown>
          </Field>
          <Field label="Who is it for">
            <Dropdown name="divisionId" defaultValue={m?.divisionId ?? ""} className={inputCls}>
              <option value="">Whole union</option>
              {divisions.map((d) => <option key={d.id} value={d.id}>{d.nameEn}</option>)}
            </Dropdown>
          </Field>

          <h3 className={`${section} border-t border-line pt-5`}>When and where</h3>
          <Field label="Starts (India time) *"><input type="datetime-local" name="startsAt" required defaultValue={toIst(m?.startsAt ?? nextHour)} className={inputCls} /></Field>
          <Field label="Ends (India time) *"><input type="datetime-local" name="endsAt" required defaultValue={toIst(m?.endsAt ?? new Date(nextHour.getTime() + 3600000))} className={inputCls} /></Field>
          <Field label="How it is held" hint="Online and mixed meetings get a Google Meet link.">
            <Dropdown name="mode" defaultValue={m?.mode ?? "online"} className={inputCls}>
              {MODES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Dropdown>
          </Field>
          <div className="hidden sm:block" />
          <Field label="Venue (English)" hint="Needed for in-person and both."><input name="venueEn" defaultValue={m?.venueEn ?? ""} className={inputCls} /></Field>
          <Field label="Venue (Hindi)"><input name="venueHi" defaultValue={m?.venueHi ?? ""} className={inputCls} /></Field>

          <h3 className={`${section} border-t border-line pt-5`}>Agenda</h3>
          <Field label="Agenda (English) *" hint="One point per line."><textarea name="agendaEn" required rows={6} defaultValue={m?.agendaEn ?? ""} className={inputCls} /></Field>
          <Field label="Agenda (Hindi)"><textarea name="agendaHi" rows={6} defaultValue={m?.agendaHi ?? ""} className={inputCls} /></Field>
          <OtherLanguages
            className="sm:col-span-2"
            fields={[{ name: "title", label: "Title" }, { name: "venue", label: "Venue" }, { name: "agenda", label: "Agenda", rows: 4 }]}
            value={m?.i18n}
          />

          <h3 className={`${section} border-t border-line pt-5`}>Notice and website</h3>
          <div className="sm:col-span-2"><UploadField name="notice" label="Notice of the meeting (PDF, Word, JPG or PNG)" kind="document" folder="meetings" initial={m?.noticeUrl ? [m.noticeUrl] : []} /></div>
          <label className="flex items-start gap-3 font-semibold sm:col-span-2">
            <input type="checkbox" name="isPublic" defaultChecked={m?.isPublic ?? false} className="mt-0.5 h-6 w-6 shrink-0" />
            <span>
              Show on the public website
              <span className="mt-1 block text-sm font-normal text-muted">Visitors then see the title, date, place, notice, agenda, resolutions and minutes under Meetings. The invitee list and attendance always stay private. Leave this off for a private meeting.</span>
            </span>
          </label>

          {isNew && (
            <div className="border-t border-line pt-5 sm:col-span-2">
              <h3 className="mb-1 font-display text-2xl font-bold">Who to invite</h3>
              <p className="mb-4 text-sm text-muted">Everyone in the list is invited; press Remove for anyone you want to leave out. People who are not office bearers can be added below.</p>
              <PeoplePicker {...picker} />
              <div className="mt-8 border-t border-line pt-5">
                <h4 className="mb-4 font-display text-xl font-bold">Invite other people</h4>
                                <ExtraPeople />
              </div>
            </div>
          )}

          <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-wrap items-center gap-4 border-t border-line bg-white px-5 py-4 sm:-mx-6 sm:-mb-6 sm:col-span-2 sm:px-6">
            <SubmitButton className="btn-primary min-h-12 px-10 text-lg">{isNew ? "Schedule meeting" : "Save changes"}</SubmitButton>
            {googleMeetConfigured() && <p className="text-sm font-semibold">Online and mixed meetings get their Google Meet link when you press this.</p>}
          </div>
        </Card>
      </form>

      {m && (
        <>
          <h2 id="people" className={step}><span className={stepNo}>2</span> Invitees ({invitees.length})</h2>
          <Card className="space-y-8">
            {meet && invitees.length > MEET_LIMIT && <p className="text-sm font-semibold text-brand">Only {MEET_LIMIT} people can be in one Google Meet on a free account.</p>}

            {invitees.length > 0 && (
              <InvitePanel
                meetingId={m.id}
                shareToken={m.shareToken}
                lang={linkLang}
                title={m.titleHi && linkLang === "hi" ? m.titleHi : m.titleEn}
                when={whenText}
                people={invitees.map((i) => ({ name: i.name, mobile: i.mobile }))}
              />
            )}

            {invitees.length > 0 && (
              <div>
                <p className="mb-3 text-sm text-muted">
                  {count.yes} coming
                  {showAttendance && <> · <strong className="text-ink">{count.attended} attended</strong> · {invitees.length - count.attended} did not attend</>}
                </p>
                <div className="overflow-x-auto border border-line">
                  <table className="w-full text-[0.95rem]">
                    <thead className="border-b-2 border-brand bg-white"><tr><th className={th}>Name</th><th className={th}>Mobile</th><th className={th}>Reply</th>{showAttendance && <th className={th}>Attendance</th>}<th className={th}><span className="sr-only">Remove</span></th></tr></thead>
                    <tbody className="divide-y divide-line">
                      {invitees.map((i) => (
                        <tr key={i.id}>
                          <td className={td}>
                            <p className="font-semibold">{i.name}</p>
                            {i.designation && <p className="text-sm text-muted">{i.designation}</p>}
                          </td>
                          <td className={`${td} whitespace-nowrap text-sm`}>{i.mobile ?? <span className="font-semibold text-brand">No number</span>}</td>
                          <td className={td}>{RSVPS.find((o) => o.value === i.rsvp)?.label ?? i.rsvp}</td>
                          {showAttendance && (
                            <td className={td}>
                              {i.attended ? <span className="font-semibold text-ink">Attended{i.joinedAt ? <span className="block text-sm font-normal text-muted">Joined at {fmtTime(i.joinedAt)}</span> : null}</span> : <span className="text-muted">Did not attend</span>}
                            </td>
                          )}
                          <td className={td}>
                            <form action={removeInvitees}>
                              <input type="hidden" name="meetingId" value={m.id} />
                              <input type="hidden" name="remove" value={i.id} />
                              <button className="rounded-full border-2 border-brand px-4 py-1.5 text-sm font-semibold text-brand hover:bg-brand hover:text-white" aria-label={`Remove ${i.name}`}>Remove</button>
                            </form>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {m.mode === "in_person" && now.getTime() >= m.startsAt.getTime() && <p className="mt-2 text-sm text-muted">This meeting is in person, so attendance is not recorded here.</p>}
              </div>
            )}

            <form action={addOfficeBearers} className="space-y-4 border-t border-line pt-6">
              <input type="hidden" name="meetingId" value={m.id} />
              <h3 className="font-display text-xl font-bold">Add office bearers</h3>
              <PeoplePicker key={invitees.length} {...picker} invited={invitees.flatMap((i) => (i.officeBearerId ? [i.officeBearerId] : []))} startDivision={m.divisionId} />
              <SubmitButton className="btn-primary px-6 py-2.5">Add selected people</SubmitButton>
            </form>

            <form action={addInvitees} className="space-y-3 border-t border-line pt-6">
              <input type="hidden" name="meetingId" value={m.id} />
              <h3 className="font-display text-xl font-bold">Add other people</h3>
              <ExtraPeople />
              <SubmitButton className="rounded-full border-2 border-ink px-5 py-2.5 font-semibold hover:bg-ink hover:text-white">Add to list</SubmitButton>
            </form>
          </Card>

          <form action={saveRecord} className="mt-8">
            <input type="hidden" name="id" value={m.id} />
            <Card className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <h2 id="record" className={`${step} sm:col-span-2`}><span className={stepNo}>3</span> After the meeting: minutes and record</h2>
              {over ? (
                <div className="border-2 border-brand bg-paper p-5 sm:col-span-2">
                  <h3 className="font-display text-xl font-bold">{m.minutesUrl || m.minutesText ? "Minutes of the meeting (MOM)" : "The meeting is over. Upload the minutes (MOM)."}</h3>
                  <p className="mt-1 text-sm text-muted">Upload the signed MOM, or type it below, then press Save the record. Saving also marks the meeting Completed.</p>
                  <div className="mt-4"><UploadField name="minutes" label="Upload MOM (PDF, Word, JPG or PNG)" kind="document" folder="meetings" initial={m.minutesUrl ? [m.minutesUrl] : []} /></div>
                  <Field label="Or type the minutes" className="mt-4"><textarea name="minutesText" rows={8} defaultValue={m.minutesText ?? ""} className={inputCls} /></Field>
                </div>
              ) : (
                <>
                  <p className="text-sm text-muted sm:col-span-2">The minutes (MOM) can be uploaded here as soon as the meeting is over.</p>
                  <div className="sm:col-span-2"><UploadField name="minutes" label="Minutes (PDF, Word, JPG or PNG)" kind="document" folder="meetings" initial={m.minutesUrl ? [m.minutesUrl] : []} /></div>
                  <Field label="Minutes in text" className="sm:col-span-2"><textarea name="minutesText" rows={8} defaultValue={m.minutesText ?? ""} className={inputCls} /></Field>
                </>
              )}
              <Field label="What happened">
                <Dropdown name="status" defaultValue={m.status} className={inputCls}>
                  <option value="scheduled">Scheduled</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </Dropdown>
              </Field>
              <Field label="Link to the recording" hint="Paste the link to a recording made elsewhere."><input name="recordingUrl" defaultValue={m.recordingUrl ?? ""} className={inputCls} /></Field>
              <Field label="Resolutions (English)" hint="One resolution per line. Shown publicly only when the meeting is public."><textarea name="resolutionsEn" rows={5} defaultValue={m.resolutionsEn ?? ""} className={inputCls} /></Field>
              <Field label="Resolutions (Hindi)"><textarea name="resolutionsHi" rows={5} defaultValue={m.resolutionsHi ?? ""} className={inputCls} /></Field>
              <OtherLanguages className="sm:col-span-2" fields={[{ name: "resolutions", label: "Resolutions", rows: 4 }]} value={m.i18n} />
              <Field label="Private notes" hint="Only you can see these." className="sm:col-span-2"><textarea name="notes" rows={3} defaultValue={m.notes ?? ""} className={inputCls} /></Field>
              <div className="sm:col-span-2"><SubmitButton className="btn-primary px-6 py-3">Save the record</SubmitButton></div>
            </Card>
          </form>

        </>
      )}
    </>
  );
}
