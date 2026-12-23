import { requireAdmin } from "@/lib/auth";
import DivisionForm from "../DivisionForm";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Add division" };

export default async function NewDivision({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireAdmin(["super_admin", "editor"]);
  const sp = await searchParams;
  return <DivisionForm error={!!sp.error} />;
}
