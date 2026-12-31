import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import PanelLoader from "./PanelLoader";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { requireAdmin, type Role } from "@/lib/auth";
import { getMeetingAlerts } from "@/lib/meetings";
import { roleLabel } from "@/lib/roles";
import { logout } from "../login/actions";
import { Icon, type IconName } from "../Icon";
import AutoHindi from "./AutoHindi";
import NavLink from "./NavLink";
import PanelFrame from "./PanelFrame";

// The panel always depends on the signed-in admin, so it is rendered per request and has no static shell.
export const instant = false;

type NavItem = { href: string; label: string; icon: IconName; roles: Role[] };
/** The menu, in groups, so a long list of sections can be scanned. A group with nothing for the signed-in role is left out. */
const NAV: { title: string | null; items: NavItem[] }[] = [
  {
    title: null,
    items: [{ href: "/admin", label: "Dashboard", icon: "dashboard", roles: ["super_admin", "editor", "division_admin"] }],
  },
  {
    title: "Website content",
    items: [
      { href: "/admin/posts", label: "Orders & news", icon: "posts", roles: ["super_admin", "editor"] },
      { href: "/admin/pages", label: "Pages", icon: "pages", roles: ["super_admin", "editor"] },
      { href: "/admin/gallery", label: "Photo gallery", icon: "gallery", roles: ["super_admin", "editor"] },
      { href: "/admin/reels", label: "Reels", icon: "reels", roles: ["super_admin", "editor"] },
      { href: "/admin/meeting-sections", label: "Meeting pages", icon: "meetings", roles: ["super_admin"] },
      { href: "/admin/events", label: "Events", icon: "events", roles: ["super_admin", "editor"] },
      { href: "/admin/polls", label: "Polls & surveys", icon: "polls", roles: ["super_admin", "editor"] },
    ],
  },
  {
    title: "Members and meetings",
    items: [
      { href: "/admin/members", label: "Members", icon: "members", roles: ["super_admin", "division_admin"] },
      { href: "/admin/feed", label: "Feed & moderation", icon: "feed", roles: ["super_admin", "editor"] },
      { href: "/admin/grievances", label: "Grievances", icon: "grievances", roles: ["super_admin", "editor", "division_admin", "branch_admin"] },
      { href: "/admin/meetings", label: "Meetings", icon: "meetings", roles: ["super_admin"] },
    ],
  },
  {
    title: "The union",
    items: [
      { href: "/admin/officials", label: "Office bearers", icon: "officials", roles: ["super_admin", "editor", "division_admin"] },
      { href: "/admin/divisions", label: "Divisions & branches", icon: "divisions", roles: ["super_admin", "editor"] },
      { href: "/admin/wings/women", label: "Women Wing", icon: "wings", roles: ["super_admin", "editor"] },
      { href: "/admin/wings/youth", label: "Youth NRMU", icon: "wings", roles: ["super_admin", "editor"] },
      { href: "/admin/departments", label: "Departments", icon: "departments", roles: ["super_admin"] },
    ],
  },
  {
    title: "Settings",
    items: [
      { href: "/admin/settings", label: "Site text", icon: "settings", roles: ["super_admin"] },
      { href: "/admin/navigation", label: "Menus & links", icon: "navigation", roles: ["super_admin"] },
      { href: "/admin/users", label: "Admin users", icon: "users", roles: ["super_admin"] },
    ],
  },
];

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PanelLoader />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin(["super_admin", "editor", "division_admin", "branch_admin"]);
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((n) => n.roles.includes(admin.role)) })).filter((g) => g.items.length > 0);
  // a division or branch admin also sees which unit is theirs
  const unit =
    admin.role === "branch_admin" || admin.role === "division_admin"
      ? (
          (await getDb().execute(
            admin.role === "branch_admin"
              ? sql`select name_en as n from branches where id = ${admin.branchId ?? -1}`
              : sql`select name_en as n from divisions where id = ${admin.divisionId ?? -1}`,
          )) as unknown as { rows: { n: string }[] }
        ).rows[0]?.n
      : undefined;
  // meetings that are on now or later today, shown as a badge on the Meetings link
  // registrations waiting for approval: all of them for a super admin, the division's own for a division admin
  const waiting =
    admin.role === "editor" || admin.role === "branch_admin"
      ? 0
      : Number(
          (
            (await getDb().execute(
              sql`select count(*)::int as n from members where status = 'pending' ${admin.role === "division_admin" ? sql`and division_id = ${admin.divisionId ?? -1}` : sql``}`,
            )) as unknown as { rows?: { n: number }[] } & { n: number }[]
          ).rows?.[0]?.n ?? 0,
        );
  const meetingsToday = admin.role === "super_admin" ? (await getMeetingAlerts()).filter((a) => a.group !== "soon").length : 0;
  // members' posts waiting for approval and reported things not looked at yet
  const moderation =
    admin.role === "division_admin" || admin.role === "branch_admin"
      ? 0
      : Number(
          (
            (await getDb().execute(
              sql`select (select count(*) from member_posts where status = 'pending') + (select count(*) from (select distinct target, target_id from feed_reports where status = 'open') r) as n`,
            )) as unknown as { rows?: { n: number }[] }
          ).rows?.[0]?.n ?? 0,
        );
  const badges: Record<string, { n: number; label: string }> = {
    "/admin/members": { n: waiting, label: "waiting" },
    "/admin/feed": { n: moderation, label: "to look at" },
    "/admin/meetings": { n: meetingsToday, label: "today" },
  };
  const sidebar = (
    <>
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
        <Image src="/logo.jpg" alt="" width={44} height={44} className="h-11 w-11 rounded-full ring-2 ring-signal" />
        <div className="leading-tight">
          <p className="font-display text-2xl font-bold">NRMU</p>
          <p className="text-xs text-dim">Admin panel</p>
        </div>
      </div>
      <nav aria-label="Admin" className="flex-1 space-y-5 px-3 py-4">
        {groups.map((g) => (
          <div key={g.title ?? "start"}>
            {g.title && <p className="px-3 pb-1.5 text-xs font-semibold text-dim/80">{g.title}</p>}
            <div className="space-y-0.5">
              {g.items.map((n) => {
                const b = badges[n.href];
                return (
                  <NavLink
                    key={n.href}
                    href={n.href}
                    icon={n.icon}
                    badge={b && b.n > 0 ? <span aria-label={`${b.n} ${b.label}`} className="inline-grid h-5 min-w-5 place-items-center rounded-full bg-signal px-1.5 text-xs font-bold text-ink">{b.n}</span> : undefined}
                  >
                    {n.label}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="space-y-3 border-t border-white/10 px-4 py-4 text-sm">
        <Link href="/en" target="_blank" className="flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-dim hover:bg-white/10 hover:text-signal">
          <Icon name="external" className="h-[1.15rem] w-[1.15rem]" /> View website
        </Link>
        <div className="flex items-center gap-3 px-1">
          <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-signal font-bold text-ink">{admin.name.trim().charAt(0).toUpperCase()}</span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-semibold">{admin.name}</p>
            <p className="mt-0.5 truncate text-xs text-signal">{[roleLabel(admin.role), unit].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <form action={logout}>
          <button className="flex w-full items-center justify-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold hover:bg-white/10">
            <Icon name="logout" className="h-4 w-4" /> Sign out
          </button>
        </form>
      </div>
    </>
  );
  return (
    <>
      <AutoHindi />
      <PanelFrame sidebar={sidebar}>{children}</PanelFrame>
    </>
  );
}
