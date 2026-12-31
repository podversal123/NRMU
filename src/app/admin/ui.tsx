import Link from "next/link";
import { Icon } from "./Icon";
import Toast from "@/components/Toast";
import { toastStamp } from "@/lib/toast-stamp";

export const inputCls =
  "mt-1.5 w-full rounded-lg border-2 border-line bg-white px-3.5 py-2.5 text-base focus:border-ink focus:outline-none";

export function PageTitle({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold leading-tight">{title}</h1>
        {sub && <p className="mt-1 text-muted [overflow-wrap:anywhere]">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`min-w-0 rounded-xl border border-line bg-white p-5 sm:p-6 ${className}`}>{children}</section>;
}

export function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block text-[0.95rem] font-semibold ${className}`}>
      {label}
      {children}
      {hint && <span className="mt-1.5 block text-sm font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function LinkButton({ href, children, variant = "gold" }: { href: string; children: React.ReactNode; variant?: "gold" | "line" }) {
  return variant === "gold" ? (
    <Link href={href} className="btn-primary px-5 py-2.5 text-sm">
      {children}
    </Link>
  ) : (
    <Link href={href} className="rounded-full border-2 border-ink px-5 py-2 text-sm font-semibold hover:bg-ink hover:text-white">
      {children}
    </Link>
  );
}

/** The result of the last action. Used by server pages only: the random trigger shows it again after a second save. */
export function Notice({ kind = "ok", children }: { kind?: "ok" | "err"; children: React.ReactNode }) {
  return (
    <Toast kind={kind} trigger={toastStamp()}>
      {children}
    </Toast>
  );
}

const TONES = {
  ok: "text-[#1b5e30]",
  wait: "text-[#8a5a00]",
  bad: "text-brand",
  off: "text-muted",
  info: "text-ink",
  live: "text-brand",
} as const;
export type Tone = keyof typeof TONES;

/** A status, as plain coloured text. Green is fine, amber waits, red needs action, grey is off. */
export function Badge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`inline-block whitespace-nowrap text-sm font-semibold ${TONES[tone]}`}>{children}</span>;
}

/** The button that applies a search or filter. Same height as the boxes next to it. */
export const filterBtn = "h-12 rounded-lg bg-ink px-6 font-semibold text-white hover:bg-coal2";

/** The row of search and filter boxes that sits on top of a list. */
export const toolbarCls = "flex flex-wrap items-center gap-3 border-b border-line bg-white p-4";
/** A filter drop-down, as tall as the search box. */
export const filterSelectCls = `${inputCls} !mt-0 h-12 w-auto min-w-44`;

/** The search box of a list, with a magnifier. */
export function SearchField({ name, defaultValue, placeholder }: { name: string; defaultValue?: string; placeholder: string }) {
  return (
    <div className="relative min-w-0 flex-1 basis-60 sm:max-w-md">
      <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
      <input name={name} defaultValue={defaultValue} placeholder={placeholder} aria-label={placeholder} className={`${inputCls} !mt-0 h-12 !pl-11`} />
    </div>
  );
}

export const th = "px-4 py-3 text-left text-sm font-bold text-ink";
export const td = "px-4 py-3 align-top";
