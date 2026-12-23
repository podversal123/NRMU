import type { NextRequest } from "next/server";
import { addComment, createPost, deleteComment, loadComments, reportItem, setLike } from "@/app/[lang]/feed/actions";
import type { FeedTarget } from "@/db/schema";
import { body, fail, formOf, idOf, langOf, localize, notFound, ok, withMember } from "@/lib/api";
import { getFeedPage, getFeedState, getFeedTopics, getMemberPost, getMyPosts } from "@/lib/feed";
import { getMember } from "@/lib/member-auth";

type Ctx = RouteContext<"/api/v1/feed/[[...path]]">;

const isTarget = (v: string | undefined): v is FeedTarget => v === "order" || v === "member";

/** GET /api/v1/feed, /feed/topics, /feed/mine, /feed/posts/{id}, /feed/{order|member}/{id}/comments */
export async function GET(request: NextRequest, ctx: Ctx) {
  const { path = [] } = await ctx.params;
  const lang = langOf(request);
  const q = request.nextUrl.searchParams;
  const [first, second, third] = path;

  if (!path.length) {
    const from = q.get("from");
    const page = await getFeedPage({ from: from === "union" || from === "members" ? from : "all", topic: idOf(q.get("topic") ?? undefined) ?? undefined }, q.get("cursor"));
    const member = await getMember();
    // counts and "did I like this", keyed "order:12" / "member:7"
    const state = await getFeedState(page.items, member?.id ?? null);
    return ok({ items: localize(page.items, lang), next: page.next, state });
  }
  if (path.join("/") === "topics") return ok(localize(await getFeedTopics(), lang));
  if (path.join("/") === "mine") return withMember(async (m) => ok(localize(await getMyPosts(m.id), lang)));
  if (first === "posts" && path.length === 2) {
    const id = idOf(second);
    const post = id ? await getMemberPost(id) : null;
    if (!post) return notFound();
    const member = await getMember();
    return ok({ item: localize(post, lang), state: await getFeedState([post], member?.id ?? null) });
  }
  const id = idOf(second);
  if (isTarget(first) && id && third === "comments" && path.length === 3) {
    const result = await loadComments(first, id);
    return "error" in result ? fail(lang, result.error) : ok(localize(result.comments, lang));
  }
  return notFound();
}

/** POST /api/v1/feed/posts, /feed/{order|member}/{id}/like|comments|report, /feed/comments/{id}/report */
export async function POST(request: NextRequest, ctx: Ctx) {
  const { path = [] } = await ctx.params;
  const lang = langOf(request);
  const [first, second, third] = path;

  return withMember(async () => {
    const data = await body(request);
    if (path.join("/") === "posts") {
      const state = await createPost({}, formOf(data, ["body", "topic", "anonymous"]));
      return state.error ? fail(lang, state.error) : ok({ ok: true }, 201);
    }
    const id = idOf(second);
    if (!id || path.length !== 3) return notFound();
    if (third === "report" && (isTarget(first) || first === "comments")) {
      const result = await reportItem(first === "comments" ? "comment" : (first as FeedTarget), id, String(data.reason ?? ""));
      return "error" in result ? fail(lang, result.error) : ok(result);
    }
    if (!isTarget(first)) return notFound();
    if (third === "like") {
      const result = await setLike(first, id, data.like !== false);
      return "error" in result ? fail(lang, result.error) : ok(result);
    }
    if (third === "comments") {
      const result = await addComment(first, id, data.kind === "suggestion" ? "suggestion" : "comment", String(data.body ?? ""));
      return "error" in result ? fail(lang, result.error) : ok({ total: result.total, comment: localize(result.comment, lang) }, 201);
    }
    return notFound();
  });
}

/** DELETE /api/v1/feed/comments/{id}: a member takes back their own comment. */
export async function DELETE(request: NextRequest, ctx: Ctx) {
  const { path = [] } = await ctx.params;
  const lang = langOf(request);
  const id = idOf(path[1]);
  if (path[0] !== "comments" || path.length !== 2 || !id) return notFound();
  return withMember(async () => {
    const result = await deleteComment(id);
    return "error" in result ? fail(lang, result.error) : ok(result);
  });
}
