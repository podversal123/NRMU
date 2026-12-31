"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { confirmSubscription, startSubscription } from "./actions";
import Toast from "@/components/Toast";

type Reply = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type Checkout = new (options: Record<string, unknown>) => { open: () => void };

const loadCheckout = () =>
  new Promise<Checkout>((ok, fail) => {
    const w = window as unknown as { Razorpay?: Checkout };
    if (w.Razorpay) return ok(w.Razorpay);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => (w.Razorpay ? ok(w.Razorpay) : fail(new Error("checkout")));
    script.onerror = () => fail(new Error("checkout"));
    document.body.appendChild(script);
  });

/** Pays for the e-magazine in Razorpay's own window; the page reloads its issues once the payment is verified. */
export default function SubscribeButton({ label, error, title }: { label: string; error: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const pay = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const [Razorpay, order] = await Promise.all([loadCheckout(), startSubscription()]);
      if (!order) throw new Error("order");
      new Razorpay({
        key: order.key,
        order_id: order.orderId,
        amount: order.amount,
        currency: "INR",
        name: title,
        prefill: { name: order.name, contact: order.contact, email: order.email },
        handler: async (r: Reply) => {
          if (await confirmSubscription(r.razorpay_order_id, r.razorpay_payment_id, r.razorpay_signature)) router.refresh();
          else setFailed(true);
        },
      }).open();
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };

  return (
    <>
      <button type="button" onClick={pay} disabled={busy} className="btn-primary px-6 py-3 disabled:opacity-60">
        {label}
      </button>
      {failed && <Toast trigger={undefined}>{error}</Toast>}
    </>
  );
}
