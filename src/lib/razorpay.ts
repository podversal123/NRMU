import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/** The two keys from the Razorpay dashboard, or null until they are set; with none, nothing is charged or locked. */
export function razorpayKeys() {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  return id && secret ? { id, secret } : null;
}

export async function createOrder(amountPaise: number, receipt: string): Promise<string> {
  const k = razorpayKeys();
  if (!k) throw new Error("Razorpay is not configured");
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Basic ${Buffer.from(`${k.id}:${k.secret}`).toString("base64")}` },
    body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt }),
  });
  if (!res.ok) throw new Error(`Razorpay order failed: ${res.status}`);
  return ((await res.json()) as { id: string }).id;
}

/** Checkout signs "order|payment" with the secret; only a matching signature means the payment is real. */
export function validSignature(orderId: string, paymentId: string, signature: string) {
  const k = razorpayKeys();
  if (!k) return false;
  const good = Buffer.from(createHmac("sha256", k.secret).update(`${orderId}|${paymentId}`).digest("hex"));
  const given = Buffer.from(signature);
  return good.length === given.length && timingSafeEqual(good, given);
}
