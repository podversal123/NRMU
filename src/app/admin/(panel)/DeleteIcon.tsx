"use client";

import { useFormStatus } from "react-dom";

/** Delete button on a card: asks once, then runs the given action and returns to the same list. */
export default function DeleteIcon({ id, name, back, action }: { id: number; name: string; back: string; action: (form: FormData) => void | Promise<void> }) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      <Btn name={name} />
    </form>
  );
}

function Btn({ name }: { name: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      title="Delete"
      aria-label={`Delete ${name}`}
      onClick={(e) => {
        if (!window.confirm(`Delete ${name}? This cannot be undone.`)) e.preventDefault();
      }}
      className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-brand hover:border-brand hover:bg-brand hover:text-white disabled:opacity-50"
    >
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 10v6M14 10v6" />
      </svg>
      Delete
    </button>
  );
}
