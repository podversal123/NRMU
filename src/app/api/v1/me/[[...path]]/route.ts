import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { changePassword, updateProfile } from "@/app/[lang]/member/actions";
import { getDb, schema } from "@/db";
import { body, fail, formOf, langOf, localize, notFound, ok, withMember } from "@/lib/api";
import type { Lang } from "@/lib/i18n";
import { getMember, type Member } from "@/lib/member-auth";
import { pick } from "@/lib/queries";

async function profile(m: Member, lang: Lang) {
  const db = getDb();
  const [[division], [branch], [department]] = await Promise.all([
    m.divisionId ? db.select().from(schema.divisions).where(eq(schema.divisions.id, m.divisionId)).limit(1) : [],
    m.branchId ? db.select().from(schema.branches).where(eq(schema.branches.id, m.branchId)).limit(1) : [],
    m.departmentId ? db.select().from(schema.departments).where(eq(schema.departments.id, m.departmentId)).limit(1) : [],
  ]);
  const unit = (u: { id: number; nameEn: string; nameHi: string | null; i18n: { name?: object } } | undefined) =>
    u ? { id: u.id, name: pick(lang, u.nameEn, u.nameHi, u.i18n?.name) } : null;
  // only these fields leave the server; the row also holds the password hash
  return localize(
    {
      id: m.id,
      membershipNo: m.membershipNo,
      name: m.name,
      mobile: m.mobile,
      email: m.email,
      designation: m.designation,
      photoUrl: m.photoUrl,
      status: m.status,
      validUntil: m.validUntil,
      mustChangePassword: m.mustChangePassword,
      division: unit(division),
      branch: unit(branch),
      department: unit(department),
    },
    lang,
  );
}

/** GET /api/v1/me */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/v1/me/[[...path]]">) {
  const { path = [] } = await ctx.params;
  if (path.length) return notFound();
  return withMember(async (m) => ok(await profile(m, langOf(request))));
}

/** PUT /api/v1/me (JSON, or multipart with a "photo" file) and PUT /api/v1/me/password */
export async function PUT(request: NextRequest, ctx: RouteContext<"/api/v1/me/[[...path]]">) {
  const { path = [] } = await ctx.params;
  const lang = langOf(request);

  if (path.join("/") === "password") {
    return withMember(async () => {
      const state = await changePassword({}, formOf(await body(request), ["current", "next", "again"]));
      return state.error ? fail(lang, state.error) : ok({ ok: true });
    });
  }
  if (path.length) return notFound();

  return withMember(async (m) => {
    let form: FormData;
    if (request.headers.get("content-type")?.startsWith("multipart/form-data")) form = await request.formData();
    else form = formOf(await body(request), ["name", "email", "designation", "department", "removePhoto"]);
    // a field the app did not send keeps its present value
    const keep: [string, string][] = [["name", m.name], ["email", m.email ?? ""], ["designation", m.designation ?? ""], ["department", String(m.departmentId ?? "")]];
    for (const [field, value] of keep) if (!form.has(field)) form.set(field, value);
    const state = await updateProfile({}, form);
    if (state.error) return fail(lang, state.error);
    const fresh = await getMember();
    return ok(await profile(fresh ?? m, lang));
  });
}
