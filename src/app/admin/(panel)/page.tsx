import Link from "next/link";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { fmtDay, fmtTime, getMeetingAlerts, relative } from "@/lib/meetings";
import { Icon, type IconName } from "../Icon";
import { Badge, Card, PageTitle } from "../ui";

// Always depends on the signed-in admin, so it is rendered per request.
export const instant = false;

const rowsOf = <T,>(r: unknown) => ((r as { rows?: T[] }).rows ?? (r as T[]));

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const isSuper = admin.role === "super_admin";
  const canPosts = isSuper || admin.role === "editor";
  const canMembers = isSuper || admin.role === "division_admin";
  // A division admin sees the numbers of their own division only.
  const mine = admin.role === "division_admin" ? sql`and division_id = ${admin.divisionId ?? -1}` : sql``;
  const db = getDb();
  const [counts, latest] = await Promise.all([
    db.execute(sql`
      select (select count(*)::int from posts where status = 'published') posts,
             (select count(*)::int from posts where status = 'draft') drafts,
             (select count(*)::int from office_bearers where active) officials,
             (select count(*)::int from members where status = 'pending' ${mine}) pending,
             (select count(*)::int from members where status = 'active' ${mine}) members,
             (select count(*)::int from grievances where status in ('open', 'in_progress') ${mine}) grievances`),
    canPosts
      ? db.execute(sql`select id, title_en as title, published_at::text as date, status from posts order by published_at desc, id desc limit 6`)
      : Promise.resolve([]),
  ]);
  const c = rowsOf<Record<string, number>>(counts)[0];
  const posts = rowsOf<{ id: number; title: string; date: string; status: string }>(latest);
  const alerts = isSuper ? await getMeetingAlerts() : [];
  const now = new Date();
  const first = admin.name.trim().split(/\s+/)[0];

  const tiles: { label: string; value: number; href: string; icon: IconName }[] = [
    ...(canPosts ? [{ label: "Published orders & news", value: c.posts, href: "/admin/posts", icon: "posts" as IconName }] : []),
    { label: "Office bearers", value: c.officials, href: "/admin/officials", icon: "officials" as IconName },
    ...(canMembers ? [{ label: "Active members", value: c.members, href: "/admin/members?status=active", icon: "members" as IconName }] : []),
    { label: "Open grievances", value: c.grievances, href: "/admin/grievances", icon: "grievances" as IconName },
  ];

  const attention: { label: string; value: number; href: string; icon: IconName }[] = [
    ...(canMembers ? [{ label: "Members waiting for approval", value: c.pending, href: "/admin/members?status=pending", icon: "members" as IconName }] : []),
    { label: "Grievances not closed yet", value: c.grievances, href: "/admin/grievances", icon: "grievances" as IconName },
    ...(canPosts ? [{ label: "Drafts not published", value: c.drafts, href: "/admin/posts?status=draft", icon: "pages" as IconName }] : []),
    ...(isSuper ? [{ label: "Meetings on now or today", value: alerts.filter((a) => a.group !== "soon").length, href: "/admin/meetings", icon: "meetings" as IconName }] : []),
  ].filter((a) => a.value > 0);

  const actions: { label: string; href: string; icon: IconName; show: boolean }[] = [
    { label: "Add order or news", href: "/admin/posts/new", icon: "posts", show: canPosts },
    { label: "Add office bearer", href: "/admin/officials/new", icon: "officials", show: true },
    { label: "Schedule a meeting", href: "/admin/meetings/new", icon: "meetings", show: isSuper },
    { label: "View members", href: "/admin/members", icon: "members", show: canMembers },
  ];

  return (
    <>
      <PageTitle title={`Welcome, ${first}`} action={<p className="pb-1 text-sm font-semibold text-muted">{fmtDay(now)}</p>} />
      {sp.denied && <p className="mb-6 rounded-lg border-2 border-brand bg-brand/10 px-4 py-3 text-sm font-semibold text-brand-deep">You do not have access to that section.</p>}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="flex flex-col items-start gap-3 rounded-xl border border-line bg-white p-4 transition hover:border-ink hover:shadow-sm sm:flex-row sm:items-center sm:gap-4 sm:p-5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-paper text-ink"><Icon name={t.icon} className="h-6 w-6" /></span>
            <span>
              <span className="block text-3xl font-bold leading-none">{t.value.toLocaleString("en-IN")}</span>
              <span className="mt-1.5 block text-sm font-semibold text-muted">{t.label}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className={`order-2 space-y-6 lg:order-1 ${canPosts || isSuper ? "lg:col-span-2" : "hidden"}`}>
          {canPosts && (
            <Card className="!p-0">
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
                <h2 className="font-display text-xl font-bold">Latest orders & news</h2>
                <Link href="/admin/posts" className="inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-brand">View all <Icon name="arrow" className="h-4 w-4" /></Link>
              </div>
              <ul className="divide-y divide-line">
                {posts.map((p) => (
                  <li key={p.id}>
                    <Link href={`/admin/posts/${p.id}`} className="flex items-start gap-4 px-5 py-3.5 hover:bg-paper">
                      <span className="w-24 shrink-0 pt-0.5 text-sm text-muted">{p.date}</span>
                      <span className="min-w-0 flex-1 font-medium">{p.title}</span>
                      {p.status !== "published" && <Badge tone="wait">Draft</Badge>}
                    </Link>
                  </li>
                ))}
                {posts.length === 0 && <li className="px-5 py-8 text-center text-muted">Nothing published yet.</li>}
              </ul>
            </Card>
          )}

          {isSuper && (
            <Card className="!p-0">
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
                <h2 className="font-display text-xl font-bold">{alerts.some((a) => a.group === "live") ? "A meeting is on now" : "Meetings coming up"}</h2>
                <Link href="/admin/meetings" className="inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-brand">All meetings <Icon name="arrow" className="h-4 w-4" /></Link>
              </div>
              {alerts.length > 0 ? (
                <ul className="divide-y divide-line">
                  {alerts.slice(0, 5).map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3.5">
                      <Link href={`/admin/meetings/${a.id}`} className="font-semibold hover:text-brand">{a.titleEn}</Link>
                      {a.group === "live" ? (
                        <Badge tone="live">Live now</Badge>
                      ) : (
                        <span className={`text-sm ${a.group === "soon" ? "text-muted" : "font-semibold text-brand"}`}>
                          {a.group === "today" ? `Today ${fmtTime(a.startsAt)}, ${relative(a.startsAt, now)}` : `${fmtDay(a.startsAt)}, ${fmtTime(a.startsAt)}`}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-6">
                  <p className="text-muted">No meeting is scheduled.</p>
                  <Link href="/admin/meetings/new" className="btn-primary !inline-flex items-center gap-2 px-5 py-2.5 text-sm"><Icon name="plus" className="h-4 w-4" /> Schedule a meeting</Link>
                </div>
              )}
            </Card>
          )}
        </div>

        <div className={`order-1 space-y-6 lg:order-2 ${canPosts || isSuper ? "" : "lg:col-span-3"}`}>
          <Card className="!p-0">
            <div className="border-b border-line px-5 py-4">
              <h2 className="font-display text-xl font-bold">Needs your attention</h2>
            </div>
            {attention.length > 0 ? (
              <ul className="divide-y divide-line">
                {attention.map((a) => (
                  <li key={a.label}>
                    <Link href={a.href} className="flex items-center gap-3 px-5 py-3.5 hover:bg-paper">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand/10 text-brand"><Icon name={a.icon} className="h-[1.1rem] w-[1.1rem]" /></span>
                      <span className="min-w-0 flex-1 text-[0.95rem] font-medium">{a.label}</span>
                      <span className="grid h-6 min-w-6 place-items-center rounded-full bg-brand px-2 text-xs font-bold text-white">{a.value}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-8 text-center text-muted">Nothing needs your attention right now.</p>
            )}
          </Card>

          <Card className="!p-0">
            <div className="border-b border-line px-5 py-4">
              <h2 className="font-display text-xl font-bold">Quick actions</h2>
            </div>
            <ul className="divide-y divide-line">
              {actions.filter((a) => a.show).map((a) => (
                <li key={a.label}>
                  <Link href={a.href} className="flex items-center gap-3 px-5 py-3.5 font-medium hover:bg-paper">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper text-ink"><Icon name={a.icon} className="h-[1.1rem] w-[1.1rem]" /></span>
                    <span className="flex-1">{a.label}</span>
                    <Icon name="arrow" className="h-4 w-4 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
