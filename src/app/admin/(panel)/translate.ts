"use server";

import { requireAdmin } from "@/lib/auth";
import { noEmDash } from "@/lib/text";

/**
 * English to Hindi for the admin forms, through Google's free translation address (no key; it is not a paid,
 * guaranteed service). Returns "" when it cannot, and the Hindi box is then left for the admin to type.
 */
export async function toHindi(text: string): Promise<string> {
  await requireAdmin();
  const q = text.slice(0, 5000);
  if (!q.trim()) return "";
  try {
    const res = await fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=hi&dt=t", {
      method: "POST",
      body: new URLSearchParams({ q }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return "";
    const data = (await res.json()) as [[string][]];
    return noEmDash(data[0].map((part) => part[0]).join(""));
  } catch {
    return "";
  }
}
