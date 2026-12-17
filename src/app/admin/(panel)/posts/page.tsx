import Dropdown from "@/components/Dropdown";
import Link from "next/link";
import { and, desc, eq, ilike, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { Badge, filterBtn, filterSelectCls, Notice, PageTitle, LinkButton, SearchField, toolbarCls, td, th } from "../../ui";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Orders & news" };
const SIZE = 25;

export default async function PostsAdmin({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin(["super_admin", "editor"]);
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const status = sp.status === "draft" ? "draft" : sp.status === "published" ? "published" : undefined;
  const page = Math.max(1, Number(sp.page) || 1);

  const where = and(q ? ilike(schema.posts.titleEn, `%${q}%`) : undefined, status ? eq(schema.posts.status, status) : undefined);
  const db = getDb();
  const [rows, [{ n }]] = await Promise.all([
    db.select({ id: schema.posts.id, title: schema.posts.titleEn, date: schema.posts.publishedAt, status: schema.posts.status, files: sql<number>`(select count(*)::int from post_files pf where pf.post_id = ${schema.posts.id})` })
      .from(schema.posts).where(where).orderBy(desc(schema.posts.publishedAt), desc(schema.posts.id)).limit(SIZE).offset((page - 1) * SIZE),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.posts).where(where),
  ]);
  const pages = Math.max(1, Math.ceil(n / SIZE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), page: String(p) })}`;

  return (
    <>
      <PageTitle title="Orders & news" sub={`${n.toLocaleString("en-IN")} items`} action={<LinkButton href="/admin/posts/new">+ Add new</LinkButton>} />
      {sp.deleted && <Notice>Deleted.</Notice>}
      <div className="overflow-hidden rounded-xl border border-line bg-white">
      <form className={toolbarCls}>
        <SearchField name="q" defaultValue={q} placeholder="Search by title" />
        <Dropdown name="status" defaultValue={status ?? ""} aria-label="Status" className={filterSelectCls}>
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
        </Dropdown>
        <button className={filterBtn}>Filter</button>
        {(q || status) && <Link href="/admin/posts" className="px-2 py-3 text-sm font-semibold text-brand">Clear</Link>}
      </form>
      <div className="overflow-x-auto">
        <table className="w-full text-[0.95rem]">
          <thead className="border-b-2 border-brand bg-white">
            <tr><th className={th}>Date</th><th className={th}>Title</th><th className={`${th} hidden sm:table-cell`}>Files</th><th className={`${th} hidden sm:table-cell`}>Status</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-paper">
                <td className={`${td} whitespace-nowrap font-mono text-xs`}>{r.date}</td>
                <td className={td}><Link href={`/admin/posts/${r.id}`} className="font-semibold hover:text-brand">{r.title}</Link><div className="mt-2 sm:hidden"><Badge tone={r.status === "published" ? "ok" : "wait"}>{r.status === "published" ? "Published" : "Draft"}</Badge></div></td>
                <td className={`${td} hidden sm:table-cell`}>{Number(r.files) || "-"}</td>
                <td className={`${td} hidden sm:table-cell`}>
                  <Badge tone={r.status === "published" ? "ok" : "wait"}>{r.status === "published" ? "Published" : "Draft"}</Badge>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-muted">Nothing found.</td></tr>}
          </tbody>
        </table>
      </div>
      </div>
      {pages > 1 && (
        <div className="mt-5 flex items-center justify-between text-sm">
          {page > 1 ? <Link href={qs(page - 1)} className="inline-block py-2.5 font-semibold text-brand">← Previous</Link> : <span />}
          <span className="text-muted">Page {page} of {pages}</span>
          {page < pages ? <Link href={qs(page + 1)} className="inline-block py-2.5 font-semibold text-brand">Next →</Link> : <span />}
        </div>
      )}
    </>
  );
}
