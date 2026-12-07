"use client";

import { useState } from "react";
import { MEET_LIMIT } from "./limits";

export type PickPerson = { id: number; name: string; post: string | null; scope: string; divisionId: number | null; branchId: number | null; hasMobile: boolean };
export type PickGroup = { id: number; name: string };
export type PickBranch = PickGroup & { divisionId: number | null };

type Level = "central" | "division" | "branch";

const SCOPES: Record<Level, string[]> = {
  central: ["central"],
  division: ["division_president", "division_secretary", "division_body"],
  branch: ["branch_president", "branch_secretary", "branch_body"],
};
const isHead = (scope: string) => scope.endsWith("_president") || scope.endsWith("_secretary");

const select = "w-full rounded-lg border-2 border-line bg-white px-3 py-2.5 text-base";
const small = "rounded-full border-2 border-line px-4 py-2 text-sm font-semibold hover:border-ink";

/**
 * Choose office bearers level by level (central, division, branch). Ticks are kept while moving between groups,
 * and every ticked person is sent with the surrounding form as a field called "ob".
 */
export default function PeoplePicker({
  people,
  divisions,
  branches,
  invited = [],
  startDivision = null,
}: {
  people: PickPerson[];
  divisions: PickGroup[];
  branches: PickBranch[];
  invited?: number[];
  startDivision?: number | null;
}) {
  const [level, setLevel] = useState<Level>(startDivision ? "division" : "central");
  const [divisionId, setDivisionId] = useState<number | "">(startDivision ?? "");
  const [branchId, setBranchId] = useState<number | "all" | "">("");
  const [headsOnly, setHeadsOnly] = useState(false);
  const [chosen, setChosen] = useState<Set<number>>(new Set());

  const already = new Set(invited);
  const ready = level === "central" || (divisionId !== "" && (level === "division" || branchId !== ""));
  const shown = !ready
    ? []
    : people.filter(
        (p) =>
          SCOPES[level].includes(p.scope) &&
          (level === "central" || p.divisionId === divisionId) &&
          (level !== "branch" || branchId === "all" || p.branchId === branchId) &&
          (level === "central" || !headsOnly || isHead(p.scope)),
      );
  const free = shown.filter((p) => !already.has(p.id));
  const allTicked = free.length > 0 && free.every((p) => chosen.has(p.id));
  const branchName = new Map(branches.map((b) => [b.id, b.name]));

  const set = (ids: number[], on: boolean) =>
    setChosen((old) => {
      const next = new Set(old);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  const total = already.size + chosen.size;

  return (
    <div className="space-y-4">
      {[...chosen].map((id) => <input key={id} type="hidden" name="ob" value={id} />)}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm font-semibold">
          1. Level
          <select className={`${select} mt-1`} value={level} onChange={(e) => { setLevel(e.target.value as Level); setBranchId(""); }}>
            <option value="central">Central</option>
            <option value="division">Division committee</option>
            <option value="branch">Branch</option>
          </select>
        </label>
        {level !== "central" && (
          <label className="block text-sm font-semibold">
            2. Division
            <select className={`${select} mt-1`} value={divisionId} onChange={(e) => { setDivisionId(Number(e.target.value) || ""); setBranchId(""); }}>
              <option value="">Choose division…</option>
              {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
        )}
        {level === "branch" && (
          <label className="block text-sm font-semibold">
            3. Branch
            <select className={`${select} mt-1`} value={branchId} disabled={divisionId === ""} onChange={(e) => setBranchId(e.target.value === "all" ? "all" : Number(e.target.value) || "")}>
              <option value="">Choose branch…</option>
              <option value="all">All branches</option>
              {branches.filter((b) => b.divisionId === divisionId).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        )}
        {level !== "central" && (
          <label className="block text-sm font-semibold">
            {level === "branch" ? "4." : "3."} Posts
            <select className={`${select} mt-1`} value={headsOnly ? "heads" : "all"} onChange={(e) => setHeadsOnly(e.target.value === "heads")}>
              <option value="all">All posts</option>
              <option value="heads">President + Secretary</option>
            </select>
          </label>
        )}
      </div>

      <div className="border-2 border-line">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper px-4 py-2.5">
          <label className="flex cursor-pointer items-center gap-3 font-semibold">
            <input type="checkbox" className="h-6 w-6" checked={allTicked} disabled={!free.length} onChange={(e) => set(free.map((p) => p.id), e.target.checked)} />
            Select all shown ({free.length})
          </label>
          <span className="text-sm text-muted">{shown.length - free.length > 0 ? `${shown.length - free.length} already invited` : ""}</span>
        </div>
        <ul className="max-h-72 divide-y divide-line overflow-y-auto">
          {!ready && <li className="px-4 py-3 text-muted">Choose the {divisionId === "" ? "division" : "branch"} above to see the names.</li>}
          {ready && !shown.length && <li className="px-4 py-3 text-muted">No office bearers are entered for this group.</li>}
          {shown.map((p) => (
            <li key={p.id}>
              <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5">
                <input type="checkbox" className="h-6 w-6 shrink-0" checked={already.has(p.id) || chosen.has(p.id)} disabled={already.has(p.id)} onChange={(e) => set([p.id], e.target.checked)} />
                <span>
                  <span className="font-semibold">{p.name}</span>
                  <span className="block text-sm text-muted">
                    {[p.post, level === "branch" && branchId === "all" && p.branchId ? branchName.get(p.branchId) : null, p.hasMobile ? null : "no mobile number"].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <p className="font-bold" aria-live="polite">Selected: {chosen.size}</p>
        {chosen.size > 0 && <button type="button" className={small} onClick={() => setChosen(new Set())}>Clear selection</button>}
        {total > MEET_LIMIT && <p className="text-sm font-semibold text-brand">{total} people in all. Google Meet on a free account lets only {MEET_LIMIT} into one meeting.</p>}
      </div>
    </div>
  );
}
