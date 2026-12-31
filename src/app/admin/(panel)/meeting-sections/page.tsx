import Link from "next/link";
import { asc, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { fmtDay, toIst } from "@/lib/meetings";
import { DeleteButton, SubmitButton } from "../../SubmitButton";
import UploadField from "../../UploadField";
import { Card, Field, Notice, PageTitle, inputCls } from "../../ui";
import { deleteEntry, saveEntry } from "./actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Meeting pages" };

type Entry = { id: number; type_id: number; title_en: string; title_hi: string | null; venue_en: string | null; agenda_en: string | null; minutes_text: string | null; notice_url: string | null; minutes_url: string | null; s_ms: string; linked: boolean };

export default async function MeetingSections({ searchParams }: { searchParams: Promise<{ section?: string; edit?: string; saved?: string; deleted?: string; error?: string }> }) {
  await requireAdmin(["super_admin"]);
  const sp = await searchParams;
  const db = getDb();
  const [types, res] = await Promise.all([
    db.select().from(schema.meetingTypes).orderBy(asc(schema.meetingTypes.sort), asc(schema.meetingTypes.id)),
    // exactly what the website lists
    db.execute(sql`
      select m.id, m.type_id, m.title_en, m.title_hi, m.venue_en, m.agenda_en, m.minutes_text, m.notice_url, m.minutes_url,
             (extract(epoch from m.starts_at) * 1000)::bigint as s_ms,
             (m.meet_event_id is not null or exists (select 1 from meeting_invitees i where i.meeting_id = m.id)) as linked
      from meetings m where m.is_public and m.status <> 'cancelled' order by m.starts_at desc, m.id desc`),
  ]);
  const entries = ((res as unknown as { rows?: Entry[] }).rows ?? (res as unknown as Entry[])) as Entry[];
  const kinds = types.filter((t) => t.active && t.showPublic);
  // each section followed by the ones inside it
  const ordered = kinds.filter((k) => !k.parentId).flatMap((k) => [k, ...kinds.filter((c) => c.parentId === k.id)]);
  const section = ordered.find((k) => k.id === Number(sp.section)) ?? ordered[0];
  if (!section) return <PageTitle title="Meeting pages" sub="No meeting section is shown on the website yet." />;
  const list = entries.filter((e) => e.type_id === section.id);
  const editing = list.find((e) => e.id === Number(sp.edit) && !e.linked);
  const when = editing ? toIst(new Date(Number(editing.s_ms))) : "";
  const time = when.slice(11, 16);

  const tab = (k: (typeof kinds)[number]) => {
    const on = k.id === section.id;
    return (
      <Link key={k.id} href={`/admin/meeting-sections?section=${k.id}`} aria-current={on ? "page" : undefined} className={`flex min-h-12 items-center justify-between gap-3 rounded-lg border-2 px-3 py-1.5 text-sm font-semibold leading-snug ${on ? "border-ink bg-ink text-light" : "border-line bg-white hover:border-ink"}`}>
        <span>{k.nameEn}</span>
        <span className="opacity-60">{entries.filter((e) => e.type_id === k.id).length}</span>
      </Link>
    );
  };

  return (
    <>
      <PageTitle title="Meeting pages" />
      {sp.saved && <Notice>Saved. It is now on the website.</Notice>}
      {sp.deleted && <Notice>Deleted.</Notice>}
      {sp.error && <Notice kind="err">Please fill in the date and the title.</Notice>}

      <nav aria-label="Meeting sections" className="mb-5 space-y-3">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">{kinds.filter((k) => !k.parentId).map(tab)}</div>
        {kinds
          .filter((p) => kinds.some((c) => c.parentId === p.id))
          .map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-muted">Inside {p.nameEn}:</p>
              {kinds.filter((c) => c.parentId === p.id).map(tab)}
            </div>
          ))}
      </nav>

      <div className="space-y-5">
        <Card>
          <h2 className="mb-4 text-xl font-bold">{editing ? "Edit entry" : `Add to ${section.nameEn}`}</h2>
          <form key={`${section.id}-${editing?.id ?? "new"}-${list.length}`} action={saveEntry} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input type="hidden" name="typeId" value={section.id} />
            <input type="hidden" name="id" value={editing?.id ?? ""} />
            <Field label="Date *"><input type="date" name="date" required defaultValue={when.slice(0, 10)} className={inputCls} /></Field>
            <Field label="Time (optional)"><input type="time" name="time" defaultValue={time === "00:00" ? "" : time} className={inputCls} /></Field>
            <Field label="Place" className="sm:col-span-2"><input name="venueEn" maxLength={300} defaultValue={editing?.venue_en ?? ""} className={inputCls} /></Field>
            <Field label="Title (English) *" className="sm:col-span-2"><input name="titleEn" required maxLength={300} defaultValue={editing?.title_en} className={inputCls} /></Field>
            <Field label="Title (Hindi)" className="sm:col-span-2"><input name="titleHi" maxLength={300} defaultValue={editing?.title_hi ?? ""} className={inputCls} /></Field>
            <Field label="Agenda" className="sm:col-span-2"><textarea name="agendaEn" rows={3} defaultValue={editing?.agenda_en ?? ""} className={inputCls} /></Field>
            <Field label="Minutes / details" className="sm:col-span-2"><textarea name="minutesText" rows={3} defaultValue={editing?.minutes_text ?? ""} className={inputCls} /></Field>
            <div className="sm:col-span-2"><UploadField name="notice" label="Notice file (PDF, Word, JPG or PNG)" kind="document" folder="meetings" initial={editing?.notice_url ? [editing.notice_url] : []} /></div>
            <div className="sm:col-span-2"><UploadField name="minutes" label="Minutes file (PDF, Word, JPG or PNG)" kind="document" folder="meetings" initial={editing?.minutes_url ? [editing.minutes_url] : []} /></div>
            <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-4">
              <SubmitButton className="btn-primary px-6 py-3">{editing ? "Save changes" : "Add to website"}</SubmitButton>
              {editing && <Link href={`/admin/meeting-sections?section=${section.id}`} className="text-sm font-semibold text-brand">Cancel</Link>}
            </div>
          </form>
        </Card>

        <Card>
          <h2 className="mb-2 text-xl font-bold">On this page now</h2>
          {list.length === 0 ? (
            <p className="text-muted">Nothing yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {list.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{e.title_en}</p>
                    <p className="text-sm text-muted">{fmtDay(new Date(Number(e.s_ms)))}</p>
                  </div>
                  {e.linked ? (
                    <Link href={`/admin/meetings/${e.id}`} className="text-sm font-semibold text-brand underline">Open in Meetings</Link>
                  ) : (
                    <div className="flex items-center gap-3">
                      <Link href={`/admin/meeting-sections?section=${section.id}&edit=${e.id}`} className="text-sm font-semibold text-brand underline">Edit</Link>
                      <form action={deleteEntry}>
                        <input type="hidden" name="id" value={e.id} />
                        <input type="hidden" name="typeId" value={section.id} />
                        <DeleteButton label="Delete" confirmText="Delete this entry permanently? This cannot be undone." />
                      </form>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
