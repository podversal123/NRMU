import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { razorpayKeys } from "./razorpay";
import { getSettings, setting } from "./queries";

/** The price of a subscription, or null while the magazine is free: it needs both Razorpay keys and a price. */
export async function magazinePlan() {
  if (!razorpayKeys()) return null;
  const s = await getSettings();
  const rupees = Number(setting(s, "config.emagazine.price", "en"));
  const months = Number(setting(s, "config.emagazine.months", "en")) || 12;
  return rupees > 0 ? { amountPaise: Math.round(rupees * 100), rupees, months } : null;
}

/** Until when a member's paid subscription runs, or null. */
export async function subscribedUntil(memberId: number): Promise<Date | null> {
  const r = await getDb().execute(sql`select max(ends_at) as until from magazine_subscriptions where member_id = ${memberId} and status = 'paid' and ends_at > now()`);
  const until = (r.rows[0] as { until: string | null }).until;
  return until ? new Date(until) : null;
}
