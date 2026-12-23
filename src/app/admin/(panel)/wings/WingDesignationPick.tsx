"use client";

import { useState } from "react";
import Dropdown from "@/components/Dropdown";
import { inputCls } from "../../ui";

/** The posts already used in this wing, with "Other" last: picking it opens a box to type a new post. */
export default function WingDesignationPick({ options, initial }: { options: string[]; initial: string }) {
  const list = initial && !options.includes(initial) ? [initial, ...options] : options;
  const [v, setV] = useState(initial);
  return (
    <div>
      <Dropdown name="designationPick" required value={v} onChange={(e) => setV(e.target.value)} className={inputCls}>
        <option value="" disabled>Select a designation</option>
        {list.map((d) => <option key={d} value={d}>{d}</option>)}
        <option value="__other">Other</option>
      </Dropdown>
      {v === "__other" && (
        <>
          <input name="designationEn" required autoFocus maxLength={120} placeholder="Type the designation" className={inputCls} />
          <input type="hidden" name="designationHi" />
        </>
      )}
    </div>
  );
}
