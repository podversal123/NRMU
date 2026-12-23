import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { body, fail, langOf, notFound, ok } from "@/lib/api";
import { answer, invitationByToken, join, meetingView } from "@/lib/app-meetings";
import { lastTen } from "@/lib/meetings";
import { limited } from "@/lib/rate-limit";

/*
 * Invited people who are not members. {token} is the shared link's secret for "enter",
 * and the person's own secret (returned by "enter") for everything else.
 */
type Ctx = RouteContext<"/api/v1/meet/[token]/[[...action]]">;

/** GET /api/v1/meet/{personToken} */
export async function GET(request: NextRequest, ctx: Ctx) {
  const { token, action = [] } = await ctx.params;
  const row = !action.length && (await invitationByToken(token));
  return row ? ok(meetingView(row, langOf(request))) : notFound();
}

/** POST /api/v1/meet/{shareToken}/enter, /api/v1/meet/{personToken}/rsvp, /api/v1/meet/{personToken}/join */
export async function POST(request: NextRequest, ctx: Ctx) {
  const { token, action = [] } = await ctx.params;
  const lang = langOf(request);

  if (action.join("/") === "enter") {
    if (!/^[0-9a-f]{64}$/.test(token)) return notFound();
    if (await limited("meetgate", { perAddress: 900, perSecret: { id: token, max: 400 }, windowSeconds: 600 })) return fail(lang, "errLimit");
    const mobile = lastTen(String((await body(request)).mobile ?? ""));
    if (mobile.length < 10) return fail(lang, "errMobile");
    const db = getDb();
    const [meeting] = await db.select({ id: schema.meetings.id }).from(schema.meetings).where(eq(schema.meetings.shareToken, token)).limit(1);
    if (!meeting) return notFound();
    const people = await db.select({ token: schema.meetingInvitees.joinToken, mobile: schema.meetingInvitees.mobile }).from(schema.meetingInvitees).where(eq(schema.meetingInvitees.meetingId, meeting.id));
    const me = people.find((p) => lastTen(p.mobile) === mobile);
    return me ? ok({ personToken: me.token }) : ok({ error: "notInvited", message: "This number is not on the invitation list for this meeting." }, 403);
  }

  const row = action.length === 1 && (await invitationByToken(token));
  if (!row) return notFound();
  if (action[0] === "rsvp") {
    const error = await answer(row, (await body(request)).answer);
    return error ? fail(lang, error) : ok({ ok: true });
  }
  if (action[0] === "join") {
    const result = await join(row, lang);
    return result.error ? fail(lang, result.error) : ok(result);
  }
  return notFound();
}
