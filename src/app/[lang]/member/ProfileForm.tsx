"use client";

import Dropdown from "@/components/Dropdown";
import { useActionState } from "react";
import PhotoInput from "@/components/PhotoInput";
import { updateProfile, type ProfileState } from "./actions";
import type { Dict, Lang } from "@/lib/i18n";
import Toast from "@/components/Toast";

const input = "mt-1 block min-h-12 w-full rounded border-2 border-line bg-white px-3 font-normal";

export default function ProfileForm({ lang, ui, values, departments, title, save, saved, photo }: {
  lang: Lang;
  ui: Dict;
  values: { name: string; email: string; designation: string; department: string; photoUrl: string | null };
  departments: { id: number; name: string }[];
  title: string;
  save: string;
  saved: string;
  photo: { label: string; remove: string; error: string };
}) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, {});
  return (
    // keyed on the stored values, so after a save the fields show exactly what was kept
    <form key={Object.values(values).join("|")} action={action} className="space-y-4 border border-line bg-white p-5 sm:p-7">
      <h2 className="text-xl font-semibold">{title}</h2>
      <input type="hidden" name="lang" value={lang} />
      <PhotoInput current={values.photoUrl} {...photo} />
      <label className="block font-medium">
        {ui.formName}
        <input name="name" required maxLength={120} autoComplete="name" defaultValue={values.name} className={input} />
      </label>
      <label className="block font-medium">
        {ui.formEmail}
        <input name="email" type="email" maxLength={160} autoComplete="email" defaultValue={values.email} className={input} />
      </label>
      <label className="block font-medium">
        {ui.formDesignation}
        <input name="designation" maxLength={120} defaultValue={values.designation} className={input} />
      </label>
      <label className="block font-medium">
        {ui.memDepartment}
        <Dropdown name="department" defaultValue={values.department} className={input}>
          {!values.department && <option value="">-</option>}
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </Dropdown>
      </label>
      {(state.error || state.done) && (
        <Toast kind={state.error ? "err" : "ok"} trigger={state}>{state.error ? ui[state.error] : saved}</Toast>
      )}
      <button type="submit" disabled={pending} className="btn-primary min-h-12 px-6 disabled:opacity-60">
        {save}
      </button>
    </form>
  );
}
