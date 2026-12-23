import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { isLang, type Dict, type Lang } from "./i18n";
import { getMember, type Member } from "./member-auth";
import { getUi, pick } from "./queries";

/* Shared by the mobile app's routes under /api/v1. */

export const langOf = (request: NextRequest): Lang => {
  const v = request.nextUrl.searchParams.get("lang") ?? "";
  return isLang(v) ? v : "en";
};

/** One person's answer is never stored by the phone's HTTP cache or by anything in between. */
export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

/** `error` is a fixed code for the app to check; `message` is the website's own wording in the asked language. */
export async function fail(lang: Lang, error: string, status = 400) {
  const ui = await getUi(lang);
  const limited = error === "errLimit" || error === "memLoginLocked";
  return ok({ error, message: ui[error as keyof Dict] || error }, limited ? 429 : status);
}

export const notFound = () => ok({ error: "notFound", message: "Not found" }, 404);
export const signInFirst = () => ok({ error: "unauthorized", message: "Sign in first" }, 401);

export async function withMember(run: (member: Member) => Promise<Response>): Promise<Response> {
  const member = await getMember();
  return member ? run(member) : signInFirst();
}

export async function body(request: NextRequest): Promise<Record<string, unknown>> {
  const data: unknown = await request.json().catch(() => null);
  return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
}

/** The website's form handlers take FormData; this makes one from the named fields of a JSON body. */
export function formOf(data: Record<string, unknown>, fields: string[]) {
  const form = new FormData();
  for (const f of fields) {
    const v = data[f];
    if (v === true) form.set(f, "on");
    else if (typeof v === "string" || typeof v === "number") form.set(f, String(v));
  }
  return form;
}

export const idOf = (v: string | undefined) => (v && /^[1-9]\d{0,8}$/.test(v) ? Number(v) : null);

type Row = Record<string, unknown>;

/**
 * Turns the database's language columns into one field in the asked language:
 * titleEn + titleHi + i18n.title becomes `title`; { en, hi, tr } becomes a plain string.
 */
export function localize(value: unknown, lang: Lang): unknown {
  if (Array.isArray(value)) return value.map((v) => localize(v, lang));
  if (!value || typeof value !== "object" || value instanceof Date) return value;
  const row = value as Row;
  if (typeof row.en === "string" && "hi" in row) return pick(lang, row.en, row.hi as string | null, row.tr as never);

  const i18n = row.i18n as Record<string, never> | null | undefined;
  const out: Row = {};
  const used = new Set(["i18n"]);
  for (const key of Object.keys(row)) {
    if (!key.endsWith("En")) continue;
    const base = key.slice(0, -2);
    const own = row[`${base}I18n`] as { name?: never } | null | undefined;
    const en = row[key] as string | null;
    out[base] = en === null ? null : pick(lang, en, row[`${base}Hi`] as string | null, own?.name ?? i18n?.[base]);
    used.add(key).add(`${base}Hi`).add(`${base}I18n`);
  }
  // pages keep their text as contentHtml + contentHtmlHi
  if ("contentHtmlHi" in row) {
    out.contentHtml = pick(lang, row.contentHtml as string, row.contentHtmlHi as string | null, i18n?.content);
    used.add("contentHtml").add("contentHtmlHi");
  }
  for (const [key, v] of Object.entries(row)) if (!used.has(key)) out[key] = localize(v, lang);
  return out;
}
