"use client";

import Dropdown from "@/components/Dropdown";
import Link from "next/link";
import { useActionState, useState } from "react";
import PhotoInput from "@/components/PhotoInput";
import { Card, Field, inputCls } from "../../../ui";
import { createMember, type AddState } from "../actions";

type Option = { id: number; nameEn: string };

export default function AddForm({ divisions, branches, departments, ownDivision }: { divisions: Option[]; branches: (Option & { divisionId: number })[]; departments: Option[]; ownDivision: number | null }) {
  const [state, action, pending] = useActionState<AddState, FormData>(createMember, {});
  const v = state.values ?? {};
  const [division, setDivision] = useState(String(ownDivision ?? ""));

  if (state.added) {
    const { id, name, mobile, temp } = state.added;
    return (
      <Card className="max-w-xl space-y-4">
        <h2 role="status" className="font-display text-2xl font-bold">{name} is added.</h2>
        <p>Give them these two things to sign in. They will be asked to choose their own password.</p>
        <dl className="border-2 border-ink bg-soft/40 p-4">
          <dt className="text-sm text-muted">Mobile number</dt>
          <dd className="select-all font-mono text-xl font-bold">{mobile}</dd>
          <dt className="mt-3 text-sm text-muted">Temporary password (shown only now)</dt>
          <dd className="select-all break-all font-mono text-2xl font-bold tracking-wider">{temp}</dd>
        </dl>
        <div className="flex flex-wrap gap-4">
          <Link href={`/admin/members/${id}`} className="btn-primary px-6 py-2.5">Open the member</Link>
          {/* a full load, so the form starts empty again */}
          <button type="button" onClick={() => window.location.reload()} className="py-2.5 font-semibold text-brand">Add another</button>
        </div>
      </Card>
    );
  }

  return (
    <form action={action}>
      <Card className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {state.error && <p role="alert" className="border-2 border-brand px-4 py-3 font-semibold text-brand-deep sm:col-span-2">{state.error}</p>}
        <div className="sm:col-span-2"><PhotoInput label="Photo" remove="Remove photo" error="That file is not a picture." /></div>
        <Field label="Name *"><input name="name" required maxLength={120} defaultValue={v.name} className={inputCls} /></Field>
        <Field label="Mobile number *" hint="The member signs in with this."><input name="mobile" required inputMode="tel" maxLength={14} defaultValue={v.mobile} className={inputCls} /></Field>
        <Field label="Email"><input name="email" type="email" maxLength={160} defaultValue={v.email} className={inputCls} /></Field>
        <Field label="Division *">
          <Dropdown name="divisionId" required value={division} onChange={(e) => setDivision(e.target.value)} disabled={ownDivision !== null} className={inputCls}>
            <option value="">Choose…</option>
            {divisions.map((d) => <option key={d.id} value={d.id}>{d.nameEn}</option>)}
          </Dropdown>
        </Field>
        <Field label="Branch">
          <Dropdown name="branchId" key={division} defaultValue={v.branchId ?? ""} className={inputCls}>
            <option value="">Not set</option>
            {branches.filter((b) => String(b.divisionId) === division).map((b) => <option key={b.id} value={b.id}>{b.nameEn}</option>)}
          </Dropdown>
        </Field>
        <Field label="Department">
          <Dropdown name="departmentId" defaultValue={v.departmentId ?? ""} className={inputCls}>
            <option value="">Not set</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.nameEn}</option>)}
          </Dropdown>
        </Field>
        <Field label="Designation"><input name="designation" maxLength={120} defaultValue={v.designation} className={inputCls} /></Field>
        <div className="sm:col-span-2">
          <button type="submit" disabled={pending} className="btn-primary px-8 py-3 disabled:opacity-60">{pending ? "Adding…" : "Add member"}</button>
        </div>
      </Card>
    </form>
  );
}
