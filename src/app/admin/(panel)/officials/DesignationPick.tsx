"use client";

import { useState } from "react";
import Dropdown from "@/components/Dropdown";
import { inputCls } from "../../ui";

/** Designation list with "Other" as the last choice: picking it opens a box to type a new title. */
export default function DesignationPick({ options, initial, canOther }: { options: { id: number; name: string }[]; initial?: number | null; canOther: boolean }) {
  const [v, setV] = useState(String(initial ?? ""));
  return (
    <div>
      <Dropdown name="designationId" required value={v} onChange={(e) => setV(e.target.value)} className={inputCls}>
        <option value="" disabled>Select a designation</option>
        {options.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        {canOther && <option value="other">Other</option>}
      </Dropdown>
      {v === "other" && (
        <input name="otherDesignation" required autoFocus maxLength={120} placeholder="Type the designation" className={inputCls} />
      )}
    </div>
  );
}
