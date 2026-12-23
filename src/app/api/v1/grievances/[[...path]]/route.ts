import type { NextRequest } from "next/server";
import { submitGrievance, suggestHelp, trackGrievance } from "@/app/[lang]/grievance/actions";
import { body, fail, formOf, langOf, notFound, ok } from "@/lib/api";

/** POST /api/v1/grievances, /api/v1/grievances/track and /api/v1/grievances/help */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/v1/grievances/[[...path]]">) {
  const { path = [] } = await ctx.params;
  const lang = langOf(request);
  const data = await body(request);

  switch (path.join("/")) {
    case "": {
      const state = await submitGrievance({}, formOf(data, ["name", "mobile", "email", "division", "branch", "type", "subject", "details"]));
      return state.error ? fail(lang, state.error) : ok({ ticket: state.ticket }, 201);
    }
    case "track": {
      const state = await trackGrievance({}, formOf({ ...data, lang }, ["ticket", "mobile", "lang"]));
      return state.error ? fail(lang, state.error) : ok(state.result);
    }
    case "help":
      return ok(await suggestHelp(String(data.text ?? ""), lang));
    default:
      return notFound();
  }
}
