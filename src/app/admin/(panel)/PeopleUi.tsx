import Image from "next/image";
import Link from "next/link";
import { dobText } from "@/lib/text";
import DeleteIcon from "./DeleteIcon";

/** The look shared by the admin lists of people (office bearers, wing committees): the website's cards, with Show or Hide, Edit and Delete. */
export type Person = { id: number; name: string; designation: string | null; place: string | null; phone: string | null; email: string | null; dob: string | null; photo: string | null; active: boolean };

export const tile = (active: boolean) =>
  `rounded-xl border-2 px-4 py-3 text-center font-semibold transition-colors ${active ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand hover:text-brand"}`;

/** The add and edit forms of a person: fields side by side across the page; photo, tick box and Save along the foot. */
export const personFields = "grid grid-cols-1 items-start gap-x-5 gap-y-5 sm:grid-cols-2 xl:grid-cols-3";
export const personFoot = "mt-6 flex flex-col gap-5 border-t border-line pt-5 sm:flex-row sm:flex-wrap sm:items-end";

export const backCls = "inline-flex h-12 items-center gap-2 rounded-full border-2 border-brand bg-white px-6 text-base font-bold text-brand transition-colors hover:bg-brand hover:text-white";

const initials = (n: string) => n.replace(/^(Sh|Shri|Smt|Dr|Com)\.?\s+/i, "").split(/[ .,]+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

type Action = (form: FormData) => void | Promise<void>;

export function PersonCard({ p, back, editBase, deleteAction, showAction }: { p: Person; back: string; editBase: string; deleteAction: Action; showAction: Action }) {
  return (
    <article className={`flex min-w-0 flex-col rounded-xl border border-line bg-white shadow-[0_2px_10px_-4px_rgba(111,26,23,0.18)]`}>
      <div className={`flex flex-1 gap-4 p-4 sm:p-5 ${p.active ? "" : "opacity-60"}`}>
        {p.photo ? (
          <Image src={p.photo} alt={p.name} width={220} height={300} sizes="112px" className="h-auto w-24 shrink-0 self-start rounded-md border border-line bg-white object-contain sm:w-28" />
        ) : (
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[#f7efdc] font-display text-xl font-semibold text-brand ring-2 ring-signal">{initials(p.name)}</div>
        )}
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <h3 className="text-[1.05rem] font-semibold leading-snug">{p.name}</h3>
          <p className="mt-0.5 text-sm font-semibold leading-snug text-brand">
            {p.designation}
            {p.place ? ` · ${p.place}` : ""}
          </p>
          {p.phone && <p className="mt-2 whitespace-nowrap text-sm font-bold">Phone: {p.phone}</p>}
          {p.email && <p className="mt-1 text-sm font-bold">Email: {p.email}</p>}
          {p.dob && <p className="mt-1 text-sm font-bold">DOB: {dobText(p.dob)}</p>}
          {!p.active && <p className="mt-1 text-xs font-bold uppercase text-muted">Hidden on website</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-4 py-2.5 sm:px-5">
        <form action={showAction} className="me-auto">
          <input type="hidden" name="id" value={p.id} />
          <input type="hidden" name="show" value={p.active ? "0" : "1"} />
          <button type="submit" aria-label={`${p.active ? "Hide" : "Show"} ${p.name}`} className={`inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold ${p.active ? "border-line bg-white text-muted hover:border-ink hover:text-ink" : "border-brand bg-brand text-white hover:bg-brand-deep"}`}>
            {p.active ? "Hide" : "Show on website"}
          </button>
        </form>
        <Link href={`${editBase}/${p.id}?back=${encodeURIComponent(back)}`} title="Edit" aria-label={`Edit ${p.name}`} className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink hover:bg-ink hover:text-white">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
          </svg>
          Edit
        </Link>
        <DeleteIcon id={p.id} name={p.name} back={back} action={deleteAction} />
      </div>
    </article>
  );
}

export function Section({ title, hint, people, addHref, back, editBase, deleteAction, showAction }: { title: string; hint?: string; people: Person[]; addHref: string; back: string; editBase: string; deleteAction: Action; showAction: Action }) {
  return (
    <section className="mb-10">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b-2 border-brand pb-2">
        <div>
          <h2 className="text-xl font-bold">{title}</h2>
          {hint && <p className="text-sm text-muted">{hint}</p>}
        </div>
        <Link href={addHref} className="btn-primary px-5 py-2.5 text-sm">+ Add person</Link>
      </div>
      {people.length ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {people.map((p) => <PersonCard key={p.id} p={p} back={back} editBase={editBase} deleteAction={deleteAction} showAction={showAction} />)}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-line bg-white px-4 py-8 text-center text-muted">Nobody added yet.</p>
      )}
    </section>
  );
}

export type UnitItem = { href: string; label: string; count?: number; active: boolean };

/** The places to choose from: Central on its own, then the divisions as tiles, the chosen one filled in. */
export function UnitList({ central, divisions, noun = "people" }: { central: UnitItem; divisions: UnitItem[]; noun?: string }) {
  const tileOf = (u: UnitItem, extra = "") => (
    <Link key={u.href} href={u.href} aria-current={u.active ? "page" : undefined} className={`${tile(u.active)} ${extra}`}>
      {u.label}
      {u.count !== undefined && <span className={`mt-0.5 block text-sm font-normal ${u.active ? "text-white/80" : "text-muted"}`}>{u.count} {u.count === 1 ? noun.replace(/people$/, "person") : noun}</span>}
    </Link>
  );
  return (
    <nav aria-label="Choose a list" className="mb-10 space-y-4">
      {tileOf(central, "block max-w-xs")}
      <div>
        <p className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">Divisions</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{divisions.map((d) => tileOf(d))}</div>
      </div>
    </nav>
  );
}

/** Kept for the pages that wrap the list and the cards: they now sit one under the other. */
export const withList = "";
