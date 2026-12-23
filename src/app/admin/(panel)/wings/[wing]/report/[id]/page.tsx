import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import UploadField from "../../../../../UploadField";
import { SubmitButton } from "../../../../../SubmitButton";
import { Card, Field, PageTitle, inputCls } from "../../../../../ui";
import { backCls } from "../../../../PeopleUi";
import { savePost as savePostAction } from "../../../../posts/actions";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;
export const metadata = { title: "Report" };

export default async function ReportForm({ params, searchParams }: { params: Promise<{ wing: string; id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin(["super_admin", "editor"]);
  const { wing, id } = await params;
  const sp = await searchParams;
  if (wing !== "women" && wing !== "youth") notFound();
  const isNew = id === "new";
  if (!isNew && !/^\d+$/.test(id)) notFound();
  const db = getDb();
  const [post] = isNew ? [] : await db.select().from(schema.posts).where(eq(schema.posts.id, Number(id))).limit(1);
  if (!isNew && !post) notFound();
  const [[setting], files, linked] = await Promise.all([
    db.select().from(schema.siteSettings).where(eq(schema.siteSettings.key, `config.${wing}.category`)).limit(1),
    isNew ? [] : db.select().from(schema.postFiles).where(eq(schema.postFiles.postId, Number(id))).orderBy(asc(schema.postFiles.sort)),
    isNew ? [] : db.select().from(schema.postCategories).where(eq(schema.postCategories.postId, Number(id))),
  ]);
  const [cat] = await db.select({ id: schema.categories.id }).from(schema.categories).where(eq(schema.categories.slug, setting?.valueEn || (wing === "women" ? "women-wing" : "youth-nrmu"))).limit(1);
  // the report always stays in the wing's category; any other category it already has is kept
  const categories = [...new Set([...(cat ? [cat.id] : []), ...linked.map((l) => l.categoryId)])];
  const back = sp.back?.startsWith(`/admin/wings/${wing}`) ? sp.back : `/admin/wings/${wing}?tab=reports`;

  return (
    <>
      <PageTitle title={isNew ? "Add report" : "Edit report"} action={<Link href={back} className={backCls}><span aria-hidden="true" className="text-xl leading-none">←</span> Back</Link>} />
      <form action={savePostAction} className="max-w-2xl">
        <input type="hidden" name="id" value={isNew ? "" : id} />
        <input type="hidden" name="back" value={back} />
        <input type="hidden" name="simple" value="1" />
        <input type="hidden" name="titleHi" defaultValue={post?.titleHi ?? ""} />
        {categories.map((c) => <input key={c} type="hidden" name="categories" value={c} />)}
        <Card className="space-y-5">
          <Field label="Title"><input name="titleEn" required defaultValue={post?.titleEn} className={inputCls} /></Field>
          <Field label="Date"><input type="date" name="date" defaultValue={post?.publishedAt ?? new Date().toISOString().slice(0, 10)} className={inputCls} /></Field>
          <Field label="Details"><textarea name="content" rows={8} defaultValue={post?.contentHtml} className={inputCls} /></Field>
          <UploadField name="files" label="Photos or files (PDF, Word)" kind="any" multiple folder="orders" initial={files.map((f) => f.url)} />
          <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" name="show" defaultChecked={(post?.status ?? "published") === "published"} className="h-6 w-6" /> Show on website</label>
          <SubmitButton className="btn-primary w-full px-6 py-3">Save</SubmitButton>
        </Card>
      </form>
    </>
  );
}

