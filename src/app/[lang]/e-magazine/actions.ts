"use server";

import { sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getMember } from "@/lib/member-auth";
import { magazinePlan } from "@/lib/magazine";
import { createOrder, razorpayKeys, validSignature } from "@/lib/razorpay";
import { clientKey, tooMany } from "@/lib/rate-limit";

/** Opens a Razorpay order for the signed-in member. The amount comes from the settings, never from the browser. */
export async function startSubscription() {
  const [member, plan] = await Promise.all([getMember(), magazinePlan()]);
  const keys = razorpayKeys();
  if (!member || !plan || !keys || (await tooMany("subscribe-ip", await clientKey(), 20, 3600))) return null;
  try {
    const orderId = await createOrder(plan.amountPaise, `mag-${member.id}-${Date.now()}`);
    await getDb().insert(schema.magazineSubscriptions).values({ memberId: member.id, amountPaise: plan.amountPaise, months: plan.months, orderId });
    return { key: keys.id, orderId, amount: plan.amountPaise, name: member.name, contact: member.mobile, email: member.email ?? "" };
  } catch {
    return null;
  }
}

/** Marks the order paid once Razorpay's signature checks out. A renewal starts when the running one ends. */
export async function confirmSubscription(orderId: string, paymentId: string, signature: string) {
  const member = await getMember();
  if (!member || !validSignature(orderId, paymentId, signature)) return false;
  await getDb().execute(sql`
    update magazine_subscriptions s set status = 'paid', payment_id = ${paymentId}, starts_at = f.start, ends_at = f.start + make_interval(months => s.months)
    from (select greatest(now(), coalesce(max(ends_at), now())) as start from magazine_subscriptions where member_id = ${member.id} and status = 'paid') f
    where s.order_id = ${orderId} and s.member_id = ${member.id} and s.status = 'created'`);
  return true;
}
