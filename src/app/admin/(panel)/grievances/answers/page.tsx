import Link from "next/link";
import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { SubmitButton } from "../../../SubmitButton";
import { Card, Field, Notice, PageTitle, inputCls } from "../../../ui";
import { saveAnswer } from "./actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Grievance answers" };

type Row = typeof schema.grievanceAnswers.$inferSelect;

function AnswerForm({ r }: { r?: Row }) {
  return (
    <form action={saveAnswer} className="grid gap-3 sm:grid-cols-2">
      {r && <input type="hidden" name="id" value={r.id} />}
      <Field label="Problem (English)"><input name="questionEn" required maxLength={300} defaultValue={r?.questionEn} className={inputCls} /></Field>
      <Field label="Problem (Hindi)"><input name="questionHi" maxLength={300} defaultValue={r?.questionHi ?? ""} className={inputCls} /></Field>
      <Field label="Answer with the rule (English)"><textarea name="answerEn" required rows={5} maxLength={4000} defaultValue={r?.answerEn} className={inputCls} /></Field>
      <Field label="Answer with the rule (Hindi)"><textarea name="answerHi" rows={5} maxLength={4000} defaultValue={r?.answerHi ?? ""} className={inputCls} /></Field>
      <Field label="Keywords" hint="Words members may type, with commas: transfer, tabadla, ट्रांसफर"><input name="keywords" maxLength={500} defaultValue={r?.keywords} className={inputCls} /></Field>
      <div className="flex items-end justify-between gap-4">
        {r ? <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" name="active" defaultChecked={r.active} className="h-6 w-6" /> Show</label> : <span />}
        <SubmitButton className="btn-primary px-6 py-2.5">{r ? "Save" : "Add"}</SubmitButton>
      </div>
    </form>
  );
}

export default async function GrievanceAnswersAdmin({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  await requireAdmin(["super_admin", "editor"]);
  const sp = await searchParams;
  const rows = await getDb().select().from(schema.grievanceAnswers).orderBy(asc(schema.grievanceAnswers.id));
  return (
    <>
      <PageTitle title="Grievance answers" sub="Common problems and their rules. A member sees the matching ones while writing a grievance." />
      <p className="mb-5"><Link href="/admin/grievances" className="font-semibold underline">Back to grievances</Link></p>
      {sp.saved && <Notice>Saved.</Notice>}
      {sp.error && <Notice kind="err">The problem and the answer are needed in English.</Notice>}
      <Card>
        <h2 className="font-display text-2xl font-bold">Add an answer</h2>
        <div className="mt-4"><AnswerForm /></div>
      </Card>
      <div className="mt-8 space-y-3">
        {rows.map((r) => (
          <details key={r.id} className="border border-line bg-white p-4">
            <summary className="cursor-pointer font-semibold">{r.questionEn}{r.active ? "" : " (hidden)"}</summary>
            <div className="mt-4"><AnswerForm r={r} /></div>
          </details>
        ))}
      </div>
    </>
  );
}
