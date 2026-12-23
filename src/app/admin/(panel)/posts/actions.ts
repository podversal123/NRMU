"use server";

import { eq, inArray, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { deleteBlobs } from "@/lib/blob";
import { purgeFeedTarget } from "@/lib/feed";
import { readI18n } from "@/lib/i18n-form";
import { htmlToText, slugify, toHtml } from "@/lib/text";

const str = (f: FormData, k: string, max = 500) => String(f.get(k) ?? "").trim().slice(0, max);
/** Where a simple form came from (an admin address): the save or delete goes back there. */
const backOf = (f: FormData) => {
  const b = str(f, "back", 200);
  return b.startsWith("/admin/") && !b.includes("//") ? b : null;
};
const withFlag = (b: string, flag: string) => `${b}${b.includes("?") ? "&" : "?"}${flag}=1`;

export async function savePost(form: FormData) {
  await requireAdmin(["super_admin", "editor"]);
  const db = getDb();
  const idRaw = str(form, "id", 12);
  const titleEn = str(form, "titleEn", 500);
  if (!titleEn) redirect(`/admin/posts/${idRaw || "new"}?error=title`);

  const html = toHtml(String(form.get("content") ?? ""));
  const text = htmlToText(html);
  const files = form.getAll("files").map(String).filter((u) => /^https:\/\//.test(u));
  const img = html.match(/<img[^>]+src="([^"]+)"/i)?.[1] ?? files.find((u) => /\.(jpe?g|png|webp|gif)$/i.test(u)) ?? null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(str(form, "date", 10)) ? str(form, "date", 10) : new Date().toISOString().slice(0, 10);
  // the simple forms (wing reports) send a "show" tick instead of the status list
  const status = form.has("simple") ? (form.get("show") === "on" ? "published" : "draft") : str(form, "status", 12) === "draft" ? "draft" : "published";
  const catIds = form.getAll("categories").map(Number).filter(Boolean);

  const values = {
    titleEn,
    titleHi: str(form, "titleHi", 500) || null,
    i18n: readI18n(form, { title: 500 }),
    excerpt: text.slice(0, 220),
    contentHtml: html,
    bodyText: text.slice(0, 30000),
    publishedAt: date,
    thumbUrl: img,
    status,
    updatedAt: new Date(),
  };

  let id = Number(idRaw);
  if (id) {
    await db.update(schema.posts).set(values).where(eq(schema.posts.id, id));
  } else {
    const [{ next }] = (await db.execute(sql`select coalesce(max(id), 0) + 1 as next from posts`)).rows as { next: number }[];
    id = Number(next);
    await db.insert(schema.posts).values({ ...values, id, slug: `${slugify(titleEn) || "post"}-${id}` });
  }

  const before = await db.select({ url: schema.postFiles.url }).from(schema.postFiles).where(eq(schema.postFiles.postId, id));
  await db.delete(schema.postFiles).where(eq(schema.postFiles.postId, id));
  if (files.length) {
    await db.insert(schema.postFiles).values(
      files.map((url, i) => ({
        postId: id,
        url,
        name: decodeURIComponent(url.split("/").pop() ?? "").replace(/\.[A-Za-z0-9]+$/, "").replace(/[-_]+/g, " ").trim() || null,
        kind: /\.pdf$/i.test(url) ? "pdf" : /\.(docx?|rtf)$/i.test(url) ? "doc" : /\.(xlsx?|csv)$/i.test(url) ? "sheet" : /\.(jpe?g|png|gif|webp)$/i.test(url) ? "image" : /\.(mp4|m4v|webm|mov)$/i.test(url) ? "video" : "file",
        sort: i,
      })),
    );
  }

  await db.delete(schema.postCategories).where(eq(schema.postCategories.postId, id));
  if (catIds.length) {
    await db.insert(schema.postCategories).values(catIds.map((c) => ({ postId: id, categoryId: c }))).onConflictDoNothing();
  }

  // Attachments taken out of the order are removed from storage, unless the text still shows them.
  await deleteBlobs(before.map((f) => f.url).filter((u) => !files.includes(u) && !html.includes(u)));

  updateTag("posts");
  updateTag("feed");
  updateTag(`post-${id}`);
  const back = backOf(form);
  redirect(back ? withFlag(back, "saved") : `/admin/posts/${id}?saved=1`);
}

export async function deletePost(form: FormData) {
  await requireAdmin(["super_admin", "editor"]);
  const id = Number(form.get("id"));
  if (id) {
    const files = await getDb().select({ url: schema.postFiles.url }).from(schema.postFiles).where(eq(schema.postFiles.postId, id));
    await getDb().delete(schema.posts).where(inArray(schema.posts.id, [id]));
    await purgeFeedTarget("order", id);
    await deleteBlobs(files.map((f) => f.url));
    updateTag("posts");
    updateTag("feed");
    updateTag(`post-${id}`);
  }
  const back = backOf(form);
  redirect(back ? withFlag(back, "deleted") : "/admin/posts?deleted=1");
}
