import "server-only";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

/** Everything the people picker needs: active office bearers with the divisions and branches they sit in. */
export async function pickerData() {
  const db = getDb();
  const [rows, divisions, branches] = await Promise.all([
    db
      .select({ id: schema.officeBearers.id, name: schema.officeBearers.nameEn, post: schema.designations.nameEn, scope: schema.officeBearers.scope, divisionId: schema.officeBearers.divisionId, branchId: schema.officeBearers.branchId, phone: schema.officeBearers.phone })
      .from(schema.officeBearers)
      .leftJoin(schema.designations, eq(schema.designations.id, schema.officeBearers.designationId))
      .where(eq(schema.officeBearers.active, true))
      .orderBy(asc(schema.officeBearers.sort), asc(schema.officeBearers.id)),
    db.select({ id: schema.divisions.id, name: schema.divisions.nameEn }).from(schema.divisions).orderBy(asc(schema.divisions.sort)),
    db.select({ id: schema.branches.id, name: schema.branches.nameEn, divisionId: schema.branches.divisionId }).from(schema.branches).orderBy(asc(schema.branches.nameEn)),
  ]);
  // the phone number itself stays on the server; the picker only needs to know whether there is one
  const people = rows.map(({ phone, ...p }) => ({ ...p, hasMobile: (phone ?? "").replace(/\D/g, "").length >= 10 }));
  return { people, divisions, branches };
}
