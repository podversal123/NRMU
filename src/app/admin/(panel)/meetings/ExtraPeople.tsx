"use client";

import { useRef, useState } from "react";

const MAX_ROWS = 50;
const box = "w-full rounded-lg border-2 border-line bg-white px-3.5 py-2.5 text-base focus:border-ink focus:outline-none";

type Row = { key: number; name: string; mobile: string; email: string };

/**
 * People who are not office bearers, one row each: a box for the name, one for the mobile number and one for the
 * e-mail (optional). Rows are sent with the surrounding form as the fields "xName", "xMobile" and "xEmail".
 */
export default function ExtraPeople() {
  const next = useRef(1);
  const [rows, setRows] = useState<Row[]>([{ key: 0, name: "", mobile: "", email: "" }]);
  const lastName = useRef<HTMLInputElement | null>(null);

  const set = (key: number, field: "name" | "mobile" | "email", value: string) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const add = () => {
    setRows((rs) => (rs.length >= MAX_ROWS ? rs : [...rs, { key: next.current++, name: "", mobile: "", email: "" }]));
    // the new row's name box is focused once it exists
    setTimeout(() => lastName.current?.focus(), 0);
  };
  const remove = (key: number) => setRows((rs) => (rs.length === 1 ? [{ key: next.current++, name: "", mobile: "", email: "" }] : rs.filter((r) => r.key !== key)));

  return (
    <div>
      <div className="hidden gap-3 px-0.5 pb-1 text-sm font-bold sm:grid sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.1fr)_5.5rem]">
        <span>Name</span>
        <span>Mobile number</span>
        <span>E-mail (optional)</span>
        <span className="sr-only">Remove</span>
      </div>
      <div className="space-y-3">
        {rows.map((r, i) => {
          const started = Boolean(r.name.trim() || r.mobile.trim() || r.email.trim());
          return (
            <div key={r.key} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.1fr)_5.5rem] sm:items-center sm:gap-3">
              <input
                ref={i === rows.length - 1 ? lastName : undefined}
                name="xName"
                value={r.name}
                onChange={(e) => set(r.key, "name", e.target.value)}
                required={started}
                maxLength={120}
                autoComplete="off"
                placeholder="Enter name"
                aria-label={`Person ${i + 1}: name`}
                className={box}
              />
              <input
                name="xMobile"
                type="tel"
                inputMode="tel"
                value={r.mobile}
                onChange={(e) => set(r.key, "mobile", e.target.value)}
                required={started}
                pattern="\+?[0-9][0-9 \-]{8,18}"
                title="At least 10 digits. For a number outside India start with + and the country code, like +44 7911 123456."
                maxLength={20}
                autoComplete="off"
                placeholder="Enter number"
                aria-label={`Person ${i + 1}: mobile number`}
                className={box}
              />
              <input
                name="xEmail"
                type="email"
                value={r.email}
                onChange={(e) => set(r.key, "email", e.target.value)}
                maxLength={160}
                autoComplete="off"
                placeholder="Enter e-mail (optional)"
                aria-label={`Person ${i + 1}: e-mail`}
                className={box}
              />
              <button
                type="button"
                onClick={() => remove(r.key)}
                className="rounded-lg border border-line px-4 py-3 text-sm font-semibold hover:border-brand hover:text-brand"
                aria-label={rows.length === 1 ? "Clear this person" : `Remove person ${i + 1}`}
              >
                {rows.length === 1 ? "Clear" : "Remove"}
              </button>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={add}
          disabled={rows.length >= MAX_ROWS}
          className="rounded-full border-2 border-ink px-5 py-2 text-sm font-semibold hover:bg-ink hover:text-white disabled:opacity-50"
        >
          + Add another person
        </button>
        <p className="text-sm text-muted">The mobile number is needed to send the link; e-mail is optional. For a number outside India start with + and the country code, like +44 7911 123456.</p>
      </div>
    </div>
  );
}
