import type { NextRequest } from "next/server";
import { body, fail, idOf, langOf, notFound, ok, withMember } from "@/lib/api";
import { answer, invitationsFor, join, meetingView } from "@/lib/app-meetings";

type Ctx = RouteContext<"/api/v1/meetings/[[...path]]">;

/** GET /api/v1/meetings and /api/v1/meetings/{id}: only meetings this member's mobile number is invited to. */
export async function GET(request: NextRequest, ctx: Ctx) {
  const { path = [] } = await ctx.params;
  const lang = langOf(request);
  return withMember(async (m) => {
    const rows = await invitationsFor(m.mobile);
    if (!path.length) return ok(rows.map((r) => meetingView(r, lang)));
    const row = path.length === 1 && rows.find((r) => r.meeting.id === idOf(path[0]));
    return row ? ok(meetingView(row, lang)) : notFound();
  });
}

/** POST /api/v1/meetings/{id}/rsvp and /api/v1/meetings/{id}/join */
export async function POST(request: NextRequest, ctx: Ctx) {
  const { path = [] } = await ctx.params;
  const lang = langOf(request);
  return withMember(async (m) => {
    const [id, action, ...rest] = path;
    const row = (await invitationsFor(m.mobile)).find((r) => r.meeting.id === idOf(id));
    if (!row || rest.length) return notFound();
    if (action === "rsvp") {
      const error = await answer(row, (await body(request)).answer);
      return error ? fail(lang, error) : ok({ ok: true });
    }
    if (action === "join") {
      const result = await join(row, lang);
      return result.error ? fail(lang, result.error) : ok(result);
    }
    return notFound();
  });
}
