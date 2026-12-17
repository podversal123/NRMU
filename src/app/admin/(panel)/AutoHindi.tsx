"use client";

import { useEffect } from "react";
import { toHindi } from "./translate";

type Box = HTMLInputElement | HTMLTextAreaElement;

/** The name of the Hindi box that goes with an English one: titleEn and titleHi, or "en:key" and "hi:key". */
const hindiName = (name: string) => (name.startsWith("en:") ? `hi:${name.slice(3)}` : /En(_\w+)?$/.test(name) ? name.replace(/En(_\w+)?$/, "Hi$1") : null);

/**
 * Fills a form's Hindi box while its English box is typed in, on every admin form. A Hindi box the admin has
 * written in themselves is never touched: only an empty one, or one still holding what was filled in here.
 */
export default function AutoHindi() {
  useEffect(() => {
    const filled = new WeakMap<Box, string>();
    const timers = new Map<Box, number>();

    const hindiFor = (en: Box) => {
      const name = hindiName(en.name);
      if (!name || !en.form) return null;
      // several rows may share a name (poll options), so the pair is the one in the same position
      const all = (n: string) => [...en.form!.elements].filter((e): e is Box => (e as Box).name === n);
      return all(name)[all(en.name).indexOf(en)] ?? null;
    };
    const free = (hi: Box) => hi.value === "" || hi.value === filled.get(hi);
    const put = (hi: Box, value: string) => {
      // through the browser's own setter, so a box whose value React holds notices the change too
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(hi), "value")!.set!.call(hi, value);
      filled.set(hi, value);
      hi.dispatchEvent(new Event("input", { bubbles: true }));
    };

    const fill = async (en: Box) => {
      const hi = hindiFor(en);
      const text = en.value;
      if (!hi || !free(hi)) return;
      // page bodies written as HTML are left alone: translating would break the tags
      if (/<[a-z/][^>]*>/i.test(text)) return;
      if (!text.trim()) return put(hi, "");
      const out = await toHindi(text);
      // an answer for older text, or a box the admin has since typed in, is dropped
      if (out && en.value === text && free(hi)) put(hi, out);
    };

    const onInput = (e: Event) => {
      const en = e.target as Box;
      if (!en.name || !hindiName(en.name)) return;
      window.clearTimeout(timers.get(en));
      timers.set(en, window.setTimeout(() => void fill(en), e.type === "change" ? 0 : 600));
    };
    document.addEventListener("input", onInput);
    document.addEventListener("change", onInput);
    return () => {
      document.removeEventListener("input", onInput);
      document.removeEventListener("change", onInput);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);
  return null;
}
