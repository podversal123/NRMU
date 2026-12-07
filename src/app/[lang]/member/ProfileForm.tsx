"use client";

import { useActionState } from "react";
import { updateProfile, type ProfileState } from "./actions";
import type { Dict, Lang } from "@/lib/i18n";

const input = "mt-1 block min-h-12 w-full rounded border-2 border-line bg-white px-3 font-normal";

export default function ProfileForm({ lang, ui, values, title, save, saved }: { lang: Lang; ui: Dict; values: { name: string; email: string; designation: string }; title: string; save: string; saved: string }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, {});
  return (
    // keyed on the stored values, so after a save the fields show exactly what was kept
    <form key={`${values.name}|${values.email}|${values.designation}`} action={action} className="space-y-4 border border-line bg-white p-5 sm:p-7">
      <h2 className="text-xl font-semibold">{title}</h2>
      <input type="hidden" name="lang" value={lang} />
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
      <p aria-live="polite" className={state.error ? "font-medium text-brand" : "font-medium text-green-800"}>
        {state.error ? ui[state.error] : state.done ? saved : ""}
      </p>
      <button type="submit" disabled={pending} className="btn-primary min-h-12 px-6 disabled:opacity-60">
        {save}
      </button>
    </form>
  );
}
