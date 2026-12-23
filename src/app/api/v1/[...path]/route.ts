import type { NextRequest } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { idOf, langOf, localize, notFound, ok } from "@/lib/api";
import { cloudinaryConfigured, reelUrls } from "@/lib/cloudinary";
import {
  getCategoryTree, getCommittee, getDivisionCards, getDivisionDetail, getEvents, getGalleryAlbum, getGalleryAlbums, getGrievanceTypes,
  getLoosePhotos, getOfficeBearerParts, getPage, getPost, getPublicMeeting, getPublicMeetingTypes, getPublicMeetings, getYears, listPostsCached, queryPosts, getFigures,
} from "@/lib/content";
import { getBranches, getDepartments, getDivisions, getFeaturedLeaders, getLatestPosts, getUi } from "@/lib/queries";

/** Public content, the same that any visitor of the website sees. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/v1/[...path]">) {
  const { path } = await ctx.params;
  const lang = langOf(request);
  const q = request.nextUrl.searchParams;
  const [name, arg, extra] = path;
  if (extra) return notFound();
  const send = (data: unknown) => (data ? ok(localize(data, lang)) : notFound());

  if (!arg) {
    switch (name) {
      case "home":
        return send({ latest: await getLatestPosts(10), leaders: await getFeaturedLeaders(), figures: await getFigures() });
      case "orders": {
        const year = /^\d{4}$/.test(q.get("year") ?? "") ? Number(q.get("year")) : undefined;
        const params = { cat: q.get("cat")?.slice(0, 80) || undefined, year, page: idOf(q.get("page") ?? undefined) ?? 1 };
        const search = q.get("q")?.trim().slice(0, 100);
        return send(search ? await queryPosts({ ...params, q: search }) : await listPostsCached(params));
      }
      case "categories":
        return send({ categories: await getCategoryTree(), years: await getYears() });
      case "events":
        return send(await getEvents());
      case "gallery":
        return send({ albums: await getGalleryAlbums(), photos: await getLoosePhotos(60) });
      case "officials":
        return send(await getOfficeBearerParts());
      case "divisions":
        return send(await getDivisionCards());
      // everything the sign-up and grievance forms need for their drop-downs
      case "lookups":
        return send({ divisions: await getDivisions(), branches: await getBranches(), departments: await getDepartments(), grievanceTypes: await getGrievanceTypes() });
      case "public-meetings":
        return send(await getPublicMeetingTypes());
      case "reels": {
        const rows = cloudinaryConfigured()
          ? await getDb().select().from(schema.reels).where(eq(schema.reels.published, true)).orderBy(asc(schema.reels.sort), desc(schema.reels.id)).limit(50)
          : [];
        return send(rows.map((r) => ({ id: r.id, titleEn: r.titleEn, titleHi: r.titleHi, i18n: r.i18n, credit: r.credit, ...reelUrls(r.publicId, r.bytes) })));
      }
      // the website's own wording (button and field labels) in the asked language
      case "ui":
        return ok(await getUi(lang));
      default:
        return notFound();
    }
  }

  const id = idOf(arg);
  switch (name) {
    case "orders":
      return send(id && (await getPost(id)));
    case "gallery":
      return send(id && (await getGalleryAlbum(id)));
    case "divisions":
      return send(await getDivisionDetail(arg.slice(0, 80)));
    case "pages":
      return send(await getPage(arg.slice(0, 120)));
    case "committee":
      return arg === "women" || arg === "youth" ? send(await getCommittee(arg)) : notFound();
    case "public-meetings":
      return send(id && (await getPublicMeeting(id)));
    // meetings of one kind: /public-meetings-by-type/{typeId}
    case "public-meetings-by-type":
      return send(id && (await getPublicMeetings(id)));
    default:
      return notFound();
  }
}
