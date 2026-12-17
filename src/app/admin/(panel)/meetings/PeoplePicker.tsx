"use client";

import Dropdown from "@/components/Dropdown";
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
 * Office bearers level by level (central, division, branch). Everyone in the group on screen is invited unless
 * removed; each of them is sent with the surrounding form as a field called "ob".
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
  const [removed, setRemoved] = useState<Set<number>>(new Set());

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
  const chosen = free.filter((p) => !removed.has(p.id));
  const branchName = new Map(branches.map((b) => [b.id, b.name]));

  const remove = (ids: number[], off: boolean) =>
    setRemoved((old) => {
      const next = new Set(old);
      for (const id of ids) {
        if (off) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  const total = already.size + chosen.length;

  return (
    <div className="space-y-4">
      {chosen.map((p) => <input key={p.id} type="hidden" name="ob" value={p.id} />)}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm font-semibold">
          1. Level
          <Dropdown className={`${select} mt-1`} value={level} onChange={(e) => { setLevel(e.target.value as Level); setBranchId(""); }}>
            <option value="central">Central</option>
            <option value="division">Division committee</option>
            <option value="branch">Branch</option>
          </Dropdown>
        </label>
        {level !== "central" && (
          <label className="block text-sm font-semibold">
            2. Division
            <Dropdown className={`${select} mt-1`} value={divisionId} onChange={(e) => { setDivisionId(Number(e.target.value) || ""); setBranchId(""); }}>
              <option value="">Choose division…</option>
              {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Dropdown>
          </label>
        )}
        {level === "branch" && (
          <label className="block text-sm font-semibold">
            3. Branch
            <Dropdown className={`${select} mt-1`} value={branchId} disabled={divisionId === ""} onChange={(e) => setBranchId(e.target.value === "all" ? "all" : Number(e.target.value) || "")}>
              <option value="">Choose branch…</option>
              <option value="all">All branches</option>
              {branches.filter((b) => b.divisionId === divisionId).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Dropdown>
          </label>
        )}
        {level !== "central" && (
          <label className="block text-sm font-semibold">
            {level === "branch" ? "4." : "3."} Posts
            <Dropdown className={`${select} mt-1`} value={headsOnly ? "heads" : "all"} onChange={(e) => setHeadsOnly(e.target.value === "heads")}>
              <option value="all">All posts</option>
              <option value="heads">President + Secretary</option>
            </Dropdown>
          </label>
        )}
      </div>

      <div className="border-2 border-line">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper px-4 py-2.5">
          <p className="font-semibold" aria-live="polite">
            {chosen.length} {chosen.length === 1 ? "person" : "people"} will be invited
            {shown.length - free.length > 0 && <span className="font-normal text-muted"> · {shown.length - free.length} already invited</span>}
          </p>
          <span className="flex flex-wrap gap-2">
            {chosen.length < free.length && <button type="button" className={small} onClick={() => remove(free.map((p) => p.id), false)}>Add all back</button>}
            {chosen.length > 0 && <button type="button" className={small} onClick={() => remove(free.map((p) => p.id), true)}>Remove all</button>}
          </span>
        </div>
        <ul className="max-h-72 divide-y divide-line overflow-y-auto">
          {!ready && <li className="px-4 py-3 text-muted">Choose the {divisionId === "" ? "division" : "branch"} above to see the names.</li>}
          {ready && !shown.length && <li className="px-4 py-3 text-muted">No office bearers are entered for this group.</li>}
          {shown.map((p) => {
            const done = already.has(p.id);
            const off = !done && removed.has(p.id);
            return (
              <li key={p.id} className={`flex items-center justify-between gap-3 px-4 py-2.5 ${off ? "bg-paper/60" : ""}`}>
                <span className={`min-w-0 ${off ? "opacity-50" : ""}`}>
                  <span className={`font-semibold ${off ? "line-through" : ""}`}>{p.name}</span>
                  <span className="block text-sm text-muted">
                    {[p.post, level === "branch" && branchId === "all" && p.branchId ? branchName.get(p.branchId) : null, p.hasMobile ? null : "no mobile number"].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {done ? (
                  <span className="shrink-0 text-sm text-muted">Already invited</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => remove([p.id], !off)}
                    aria-label={`${off ? "Add back" : "Remove"} ${p.name}`}
                    className={`min-h-10 shrink-0 rounded-full border-2 px-4 text-sm font-semibold ${off ? "border-line hover:border-ink" : "border-brand text-brand hover:bg-brand hover:text-white"}`}
                  >
                    {off ? "Add back" : "Remove"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {total > MEET_LIMIT && <p className="text-sm font-semibold text-brand">{total} people in all. Google Meet on a free account lets only {MEET_LIMIT} into one meeting.</p>}
    </div>
  );
}
