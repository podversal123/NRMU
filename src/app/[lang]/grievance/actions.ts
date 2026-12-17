"use server";

import { and, asc, eq, gte, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getGrievanceTypes } from "@/lib/content";
import { findHelp, type Help } from "@/lib/grievance-help";
import { getMember } from "@/lib/member-auth";
import { isLang, type UiKey } from "@/lib/i18n";
import { clientKey, tooMany } from "@/lib/rate-limit";
import { getBranches, getSettings, setting } from "@/lib/queries";

const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max);
const normMobile = (v: string) => v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "");

export type SubmitState = { ok?: boolean; ticket?: string; error?: UiKey; values?: Record<string, string> };

export async function submitGrievance(_prev: SubmitState, form: FormData): Promise<SubmitState> {
  if (clean(form.get("website"), 50)) return { ok: true, ticket: "" }; // honeypot

  const name = clean(form.get("name"), 120);
  const mobile = normMobile(clean(form.get("mobile"), 20));
  const email = clean(form.get("email"), 160);
  const divisionId = Number(clean(form.get("division"), 10)) || null;
  const branchId = Number(clean(form.get("branch"), 10)) || null;
  const typeId = Number(clean(form.get("type"), 10)) || null;
  const subject = clean(form.get("subject"), 200);
  const details = clean(form.get("details"), 4000);
  const values = { name, mobile, email, division: divisionId ? String(divisionId) : "", branch: branchId ? String(branchId) : "", type: typeId ? String(typeId) : "", subject, details };

  if (await tooMany("grievance-ip", await clientKey(), 20, 3600)) return { error: "errLimit", values };
  if (name.length < 2) return { error: "errName", values };
  if (!/^[6-9]\d{9}$/.test(mobile)) return { error: "errMobile", values };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "errEmail", values };
  if (!divisionId) return { error: "errDivision", values };
  // the branch must be one of that division's; only a division without branches needs none
  const branches = (await getBranches()).filter((b) => b.divisionId === divisionId);
  if (branches.length ? !branches.some((b) => b.id === branchId) : branchId) return { error: "memErrBranch", values };
  const level = branchId ? 0 : 1;
  // a type is needed whenever the admin has set some up; with none there is nothing to choose
  if (!typeId && (await getGrievanceTypes()).length > 0) return { error: "errType", values };
  if (subject.length < 3) return { error: "errSubject", values };
  if (details.length < 20) return { error: "errDetails", values };

  try {
    const db = getDb();
    const [recent] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.grievances)
      .where(and(eq(schema.grievances.mobile, mobile), gte(schema.grievances.createdAt, sql`now() - interval '1 day'`)));
    if (recent.n >= 5) return { error: "errLimit", values };

    const s = await getSettings();
    const prefix = (s["grievance.ticket_prefix"]?.en || "NRMU").replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toUpperCase();
    const now = new Date();
    const stamp = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}`;

    for (let attempt = 0; attempt < 5; attempt++) {
      const ticket = `${prefix}-${stamp}-${String(Math.floor(10000 + Math.random() * 90000))}`;
      const inserted = await db
        .insert(schema.grievances)
        .values({ ticket, name, mobile, email: email || null, divisionId, branchId, level, typeId, subject, details })
        .onConflictDoNothing({ target: schema.grievances.ticket })
        .returning({ id: schema.grievances.id });
      if (inserted.length) {
        await db.insert(schema.grievanceEvents).values({ grievanceId: inserted[0].id, kind: "created", value: String(level), public: true });
        return { ok: true, ticket };
      }
    }
    return { error: "errGeneric", values };
  } catch {
    return { error: "errGeneric", values };
  }
}

/** Suggestions for what is typed so far. A member's own grievances are looked up only for the signed-in member. */
export async function suggestHelp(text: string, lang: string): Promise<Help> {
  const none: Help = { mine: [], answers: [], orders: [] };
  const query = String(text ?? "").slice(0, 1000);
  if (query.trim().length < 4 || (await tooMany("help-ip", await clientKey(), 200, 600))) return none;
  try {
    const member = await getMember();
    return await findHelp(query, lang === "hi", member?.mobile ?? null);
  } catch {
    return none; // suggestions are extra: the form must work without them
  }
}

export type TrackResult = {
  ticket: string;
  subject: string;
  status: string;
  levelName: string;
  createdAt: string;
  events: { kind: string; value: string | null; message: string; at: string; levelName: string | null }[];
};
export type TrackState = { error?: UiKey; result?: TrackResult; values?: { ticket: string; mobile: string } };

export async function trackGrievance(_prev: TrackState, form: FormData): Promise<TrackState> {
  // same clean-up as the form: spaces or underscores in place of dashes, nothing but capitals, digits and dashes
  const ticket = clean(form.get("ticket"), 40)
    .toUpperCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^A-Z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");
  const mobile = normMobile(clean(form.get("mobile"), 20));
  const values = { ticket, mobile };
  if (!ticket || !mobile) return { error: "errTicket", values };
  // A ticket number and a mobile number must both match; this stops anyone trying many of them.
  if (await tooMany("track-ip", await clientKey(), 60, 600)) return { error: "errLimit", values };

  const db = getDb();
  const [g] = await db
    .select()
    .from(schema.grievances)
    .where(and(eq(schema.grievances.ticket, ticket), eq(schema.grievances.mobile, mobile)))
    .limit(1);
  if (!g) return { error: "gNotFound", values };

  const events = await db
    .select()
    .from(schema.grievanceEvents)
    .where(and(eq(schema.grievanceEvents.grievanceId, g.id), eq(schema.grievanceEvents.public, true)))
    .orderBy(asc(schema.grievanceEvents.createdAt), asc(schema.grievanceEvents.id));
  const s = await getSettings();
  // Names are returned in the language of the page the form was sent from.
  const formLang = String(form.get("lang") ?? "");
  const lang = isLang(formLang) ? formLang : "en";
  const level = (n: number | string | null) => (n !== null && n !== "" ? setting(s, `grievance.level.${n}`, lang) : null);

  return {
    values,
    result: {
      ticket: g.ticket,
      subject: g.subject,
      status: g.status,
      levelName: level(g.level) ?? "",
      createdAt: g.createdAt.toISOString(),
      events: events.map((e) => ({
        kind: e.kind,
        value: e.value,
        message: e.message,
        at: e.createdAt.toISOString(),
        levelName: e.kind === "level" || e.kind === "escalated" || e.kind === "created" ? level(e.value) : null,
      })),
    },
  };
}
