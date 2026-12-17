import Link from "next/link";
import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { PageTitle, td, th } from "../../ui";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Pages" };

export default async function PagesAdmin() {
  await requireAdmin(["super_admin", "editor"]);
  const rows = await getDb().select({ id: schema.pages.id, slug: schema.pages.slug, title: schema.pages.titleEn, updatedAt: schema.pages.updatedAt }).from(schema.pages).orderBy(asc(schema.pages.titleEn));
  return (
    <>
      <PageTitle title="Pages" sub="Committee pages and other long-form content." />
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-[0.95rem]">
          <thead className="border-b-2 border-brand bg-white"><tr><th className={th}>Title</th><th className={`${th} w-2/5`}>Address</th><th className={th}>Updated</th><th className={th}><span className="sr-only">Edit</span></th></tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-paper">
                <td className={td}><Link href={`/admin/pages/${r.id}`} className="font-semibold hover:text-brand">{r.title}</Link></td>
                <td className={`${td} break-all font-mono text-sm text-muted`}>/{r.slug}</td>
                <td className={`${td} whitespace-nowrap text-sm text-muted`}>{r.updatedAt.toLocaleDateString("en-IN")}</td>
                <td className={`${td} text-right`}><Link href={`/admin/pages/${r.id}`} className="inline-block rounded-full border-2 border-ink px-5 py-1.5 text-sm font-semibold hover:bg-ink hover:text-white">Edit</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
