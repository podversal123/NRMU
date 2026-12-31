"use client";

import { useMemo, useState } from "react";

type Cat = { id: number; parentId: number | null; name: string; slug: string };
type Node = Cat & { children: Node[] };

/** Shown as one-tap buttons above the list, in this order. A slug that does not exist is skipped. */
const QUICK = ["railway-board-orders", "northern-railway-orders", "negotiating-forums", "pnm", "trade-union-activities", "airf"];

/**
 * Categories as one plain list: sub-categories sit indented under their group, always visible. Tick any number of them; the ticked ones are shown
 * as chips above the list and are sent with the form as repeated `name` inputs (the same field the old list used).
 * A search box finds a category anywhere and keeps its group above it.
 */
export default function CategoryTree({ name, categories, selected }: { name: string; categories: Cat[]; selected: number[] }) {
  const [picked, setPicked] = useState<Set<number>>(() => new Set(selected));
  const [query, setQuery] = useState("");
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const roots = useMemo(() => {
    const nodes = new Map<number, Node>(categories.map((c) => [c.id, { ...c, children: [] }]));
    const top: Node[] = [];
    for (const n of nodes.values()) {
      const parent = n.parentId ? nodes.get(n.parentId) : undefined;
      (parent ? parent.children : top).push(n);
    }
    const sort = (list: Node[]) => {
      list.sort((a, b) => a.name.localeCompare(b.name));
      list.forEach((n) => sort(n.children));
    };
    sort(top);
    return top;
  }, [categories]);

  const q = query.trim().toLowerCase();
  /** With a search, only the matching categories and the groups they sit under are shown. */
  const visible = useMemo(() => {
    if (!q) return null;
    const show = new Set<number>();
    for (const c of categories) {
      if (!c.name.toLowerCase().includes(q)) continue;
      let cur: number | null = c.id;
      while (cur && !show.has(cur)) {
        show.add(cur);
        cur = byId.get(cur)?.parentId ?? null;
      }
    }
    return show;
  }, [q, categories, byId]);

  const toggle = (id: number) =>
    setPicked((p) => {
      const n = new Set(p);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  const pathOf = (id: number) => {
    const parts: string[] = [];
    let cur: number | null = id;
    while (cur && byId.get(cur)) {
      parts.unshift(byId.get(cur)!.name);
      cur = byId.get(cur)!.parentId;
    }
    return parts.join(" › ");
  };

  function branch(nodes: Node[], level: number) {
    const list = visible ? nodes.filter((n) => visible.has(n.id)) : nodes;
    if (!list.length) return null;
    return (
      <ul className={level ? "ml-7" : ""}>
        {list.map((n) => (
          <li key={n.id}>
            <label className={`flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 py-1 ${picked.has(n.id) ? "bg-soft/60" : "hover:bg-paper"}`}>
              <input type="checkbox" checked={picked.has(n.id)} onChange={() => toggle(n.id)} className="h-5 w-5 shrink-0" />
              <span className={`min-w-0 break-words ${n.children.length ? "font-semibold" : ""}`}>{n.name}</span>
            </label>
            {branch(n.children, level + 1)}
          </li>
        ))}
      </ul>
    );
  }

  const chips = [...picked].filter((id) => byId.has(id));
  const quick = QUICK.flatMap((slug) => categories.filter((c) => c.slug === slug));

  return (
    <div className="space-y-3">
      {[...picked].map((id) => (
        <input key={id} type="hidden" name={name} value={id} />
      ))}
      {quick.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">Often used</p>
          <div className="flex flex-wrap gap-2">
            {quick.map((c) => {
              const on = picked.has(c.id);
              return (
                <button key={c.id} type="button" aria-pressed={on} onClick={() => toggle(c.id)} className={`min-h-9 rounded-full border-2 px-3 py-1 text-sm font-medium ${on ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand"}`}>
                  {on ? "✓ " : "+ "}
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search categories…" aria-label="Search categories" className="w-full rounded-lg border-2 border-line bg-white px-3.5 py-2 text-base focus:border-ink focus:outline-none" />
      <div className="max-h-[32rem] overflow-y-auto rounded-lg border-2 border-line bg-white p-1.5 text-[0.95rem]">
        {branch(roots, 0)}
        {visible && visible.size === 0 && <p className="px-2 py-3 text-sm text-muted">No category matches &quot;{query}&quot;.</p>}
      </div>
      {chips.length > 0 ? (
        <div className="rounded-lg bg-paper p-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-sm">
            <p className="font-semibold">Chosen ({chips.length})</p>
            <button type="button" onClick={() => setPicked(new Set())} className="font-semibold text-brand hover:underline">
              Clear all
            </button>
          </div>
          <ul className="flex flex-wrap gap-2" aria-label="Chosen categories">
            {chips.map((id) => (
              <li key={id} className="inline-flex max-w-full items-center gap-1 rounded-full border border-line bg-white py-0.5 pl-3 pr-1 text-sm font-medium" title={pathOf(id)}>
                <span className="truncate">{byId.get(id)!.name}</span>
                <button type="button" onClick={() => toggle(id)} aria-label={`Remove ${byId.get(id)!.name}`} className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-paper">
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-muted">No category chosen yet.</p>
      )}
    </div>
  );
}
