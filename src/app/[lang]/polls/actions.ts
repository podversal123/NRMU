"use server";

import { redirect } from "next/navigation";
import { isLang } from "@/lib/i18n";
import { getMember } from "@/lib/member-auth";
import { castVote } from "@/lib/polls";
import { tooMany } from "@/lib/rate-limit";

/**
 * A signed-in member votes in a poll. The vote is secret: the member is noted only as "has voted" (poll_voters) and the
 * chosen answers are only counted. Everything changes in ONE statement, so a double click or two devices at once can
 * never count a member twice: the insert into poll_voters either happens (and the counts move) or it does not (and nothing moves).
 */
export async function votePoll(form: FormData) {
  const lang = String(form.get("lang") ?? "");
  const id = Number(form.get("poll"));
  if (!isLang(lang) || !Number.isInteger(id) || id < 1) redirect("/");
  const here = `/${lang}/polls/${id}`;

  const member = await getMember();
  if (!member) redirect(`/${lang}/member/login`);
  if (await tooMany("poll-vote", String(member.id), 30, 600)) redirect(`${here}?e=limit`);

  const result = await castVote(member, id, form.getAll("option").map(Number));
  if (result === "gone") redirect(`/${lang}/polls`);
  if (result === "other" || result === "already") redirect(here);
  redirect(result === "voted" ? `${here}?voted=1` : `${here}?e=${result}`);
}
