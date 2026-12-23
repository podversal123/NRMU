import type { NextRequest } from "next/server";
import { submitJoin } from "@/app/[lang]/join/actions";
import { body, fail, formOf, langOf, notFound, ok } from "@/lib/api";
import { memberToken, normMobile, signIn } from "@/lib/member-auth";

/** POST /api/v1/auth/login and /api/v1/auth/register */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/v1/auth/[action]">) {
  const { action } = await ctx.params;
  const lang = langOf(request);
  const data = await body(request);

  if (action === "login") {
    const mobile = normMobile(String(data.mobile ?? "").trim().slice(0, 20));
    const result = await signIn(mobile, String(data.password ?? "").slice(0, 200));
    if ("error" in result) return fail(lang, result.error, result.error === "errLimit" || result.error === "memLoginLocked" ? 429 : 401);
    const m = result.member;
    return ok({ token: memberToken(m.id), name: m.name, mustChangePassword: m.mustChangePassword });
  }

  if (action === "register") {
    const state = await submitJoin({}, formOf(data, ["name", "mobile", "email", "division", "branch", "department", "designation", "password", "password2", "consent"]));
    return state.error ? fail(lang, state.error) : ok({ ok: true }, 201);
  }

  return notFound();
}
