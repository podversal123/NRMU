import type { NextRequest } from "next/server";
import { body, fail, idOf, langOf, localize, notFound, ok, withMember } from "@/lib/api";
import { getMember } from "@/lib/member-auth";
import { canSeeTotals, castVote, getPoll, getPublicPolls, hasVoted, pollState } from "@/lib/polls";

type Ctx = RouteContext<"/api/v1/polls/[[...path]]">;

/** GET /api/v1/polls and /api/v1/polls/{id} */
export async function GET(request: NextRequest, ctx: Ctx) {
  const { path = [] } = await ctx.params;
  const lang = langOf(request);
  if (!path.length) {
    const polls = await getPublicPolls();
    return ok(
      localize(
        polls.map(({ poll: p, state }) => ({ id: p.id, titleEn: p.titleEn, titleHi: p.titleHi, descriptionEn: p.descriptionEn, descriptionHi: p.descriptionHi, i18n: p.i18n, state, voters: p.voters, endsAt: p.endsAt, divisionId: p.divisionId })),
        lang,
      ),
    );
  }

  const id = path.length === 1 ? idOf(path[0]) : null;
  const found = id ? await getPoll(id) : null;
  if (!found) return notFound();
  const { poll: p, options } = found;
  const state = pollState(p, new Date());
  if (state === "draft" || state === "scheduled") return notFound();
  const member = await getMember();
  const voted = member ? await hasVoted(p.id, member.id) : false;
  const totals = canSeeTotals(p, state, voted);
  const allowed = !p.divisionId || member?.divisionId === p.divisionId;
  return ok(
    localize(
      {
        id: p.id,
        titleEn: p.titleEn,
        titleHi: p.titleHi,
        descriptionEn: p.descriptionEn,
        descriptionHi: p.descriptionHi,
        i18n: p.i18n,
        state,
        voters: p.voters,
        endsAt: p.endsAt,
        maxChoices: p.maxChoices,
        voted,
        canVote: state === "open" && Boolean(member) && allowed && !voted,
        options: options.map((o) => ({ id: o.id, labelEn: o.labelEn, labelHi: o.labelHi, i18n: o.i18n, votes: totals ? o.votes : null })),
      },
      lang,
    ),
  );
}

/** POST /api/v1/polls/{id}/vote with { "options": [1, 2] } */
export async function POST(request: NextRequest, ctx: Ctx) {
  const { path = [] } = await ctx.params;
  const lang = langOf(request);
  const id = idOf(path[0]);
  if (!id || path.length !== 2 || path[1] !== "vote") return notFound();
  return withMember(async (member) => {
    const picked = (await body(request)).options;
    const result = await castVote(member, id, Array.isArray(picked) ? picked.map(Number) : []);
    if (result === "voted") return ok({ ok: true });
    if (result === "gone") return notFound();
    const codes = { choose: "plErrChoose", many: "plErrMany", closed: "plErrClosed", other: "plOtherDivision", already: "plAlready" } as const;
    return fail(lang, codes[result]);
  });
}
