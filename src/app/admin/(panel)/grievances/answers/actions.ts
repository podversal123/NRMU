"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";

const str = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
const PAGE = "/admin/grievances/answers";

export async function saveAnswer(form: FormData) {
  await requireAdmin(["super_admin", "editor"]);
  const id = Number(form.get("id")) || null;
  const questionEn = str(form, "questionEn", 300);
  const answerEn = str(form, "answerEn", 4000);
  if (!questionEn || !answerEn) redirect(`${PAGE}?error=1`);
  const row = {
    questionEn,
    answerEn,
    questionHi: str(form, "questionHi", 300) || null,
    answerHi: str(form, "answerHi", 4000) || null,
    keywords: str(form, "keywords", 500),
    active: !id || form.get("active") === "on",
  };
  if (id) await getDb().update(schema.grievanceAnswers).set(row).where(eq(schema.grievanceAnswers.id, id));
  else await getDb().insert(schema.grievanceAnswers).values(row);
  redirect(`${PAGE}?saved=1`);
}
