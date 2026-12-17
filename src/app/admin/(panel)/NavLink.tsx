"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "../Icon";

/** A side menu link that stays lit while its section is open, including the pages inside it. */
export default function NavLink({ href, icon, badge, children }: { href: string; icon: IconName; badge?: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname();
  // "/admin" is the start of every address, so the dashboard is lit only on itself
  const here = href === "/admin" ? path === href : path === href || path.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={here ? "page" : undefined}
      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.95rem] font-medium ${here ? "bg-white/10 text-signal shadow-[inset_3px_0_0_var(--gold)]" : "text-dim hover:bg-white/10 hover:text-white"}`}
    >
      <Icon name={icon} className={`h-[1.15rem] w-[1.15rem] ${here ? "text-signal" : "opacity-80"}`} />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {badge}
    </Link>
  );
}
