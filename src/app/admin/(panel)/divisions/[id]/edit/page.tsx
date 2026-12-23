import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import DivisionForm from "../../DivisionForm";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Edit division" };

export default async function EditDivision({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  await requireAdmin(["super_admin", "editor"]);
  const { id } = await params;
  const sp = await searchParams;
  if (!/^\d+$/.test(id)) notFound();
  const [d] = await getDb().select().from(schema.divisions).where(eq(schema.divisions.id, Number(id))).limit(1);
  if (!d) notFound();
  return <DivisionForm division={d} error={!!sp.error} />;
}
