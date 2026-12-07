"use client";

export default function PrintNow({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary min-h-11 px-6">
      {label}
    </button>
  );
}
