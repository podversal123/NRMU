"use client";

import { useActionState, useState } from "react";
import Icon from "@/components/Icon";
import { login, type LoginState } from "./actions";

const box = "relative mt-2";
const input = "field-bare block min-h-13 w-full rounded-lg border-2 border-white/15 bg-white/5 ps-12 pe-4 text-base font-normal text-light transition focus:border-signal focus:bg-white/10 focus:outline-none";
const mark = "pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-dim";

export default function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [email, setEmail] = useState("");
  const [shown, setShown] = useState(false);
  const [remember, setRemember] = useState(false);
  return (
    <form action={action} className="space-y-5 rounded-xl border border-white/10 border-t-2 border-t-signal bg-white/5 p-7 shadow-2xl shadow-black/40">
      {state.error && (
        <p role="alert" className="rounded-lg border border-signal bg-signal/10 px-4 py-3 text-sm font-semibold text-soft">
          {state.error}
        </p>
      )}
      <label className="block text-sm font-semibold text-light">
        Email or ID
        {/* kept in state so a wrong password does not clear the address */}
        <span className={`${box} block`}>
          <input name="email" type="text" required autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
          <span className={mark}><Icon name="mail" size={18} /></span>
        </span>
      </label>
      <div>
        <label htmlFor="password" className="block text-sm font-semibold text-light">
          Password
        </label>
        <div className={box}>
          <input id="password" name="password" type={shown ? "text" : "password"} required autoComplete="current-password" className={`${input} pe-14`} />
          <span className={mark}>
            <svg viewBox="0 0 24 24" className="size-[1.125rem]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
          </span>
          <button type="button" onClick={() => setShown((v) => !v)} aria-pressed={shown} aria-controls="password" aria-label={shown ? "Hide password" : "Show password"} title={shown ? "Hide password" : "Show password"} className="absolute end-1.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-dim hover:bg-white/10 hover:text-signal">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
              {/* struck through while the password is showing: pressing again hides it */}
              {shown && <path d="M4 4l16 16" />}
            </svg>
          </button>
        </div>
      </div>
      {/* defaultChecked, not checked: the form reset after a failed sign-in then keeps the tick */}
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-light">
        <input type="checkbox" name="remember" defaultChecked={remember} onChange={(e) => setRemember(e.target.checked)} className="check-gold size-5" />
        Remember me
      </label>
      <button type="submit" disabled={pending} className="btn-gold flex min-h-13 w-full items-center justify-center gap-2 px-6 text-lg disabled:cursor-wait disabled:opacity-60">
        {pending && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-ink/30 border-t-ink" />}
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-center text-sm text-dim">Forgot your password? Ask the super admin to reset it.</p>
    </form>
  );
}
