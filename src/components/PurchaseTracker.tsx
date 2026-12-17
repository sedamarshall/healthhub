"use client";

import { useEffect } from "react";
import { sendEvent, type AnalyticsItem } from "@/lib/analytics";

/**
 * Sends the Google Analytics "purchase" once per paid order (Google Ads imports it as the sales conversion).
 * Rendered on the order page only for the customer and only soon after payment; this browser remembers
 * which orders it has sent, and Analytics also drops a repeated transaction_id.
 */
export function PurchaseTracker({ order }: { order: { number: string; total: number; deliveryFee: number; coupon?: string; items: AnalyticsItem[] } }) {
  useEffect(() => {
    const key = `ga-purchase-${order.number}`;
    try {
      if (localStorage.getItem(key)) return;
    } catch {}
    void sendEvent("purchase", {
      transaction_id: order.number,
      currency: "KES",
      value: order.total,
      shipping: order.deliveryFee,
      ...(order.coupon ? { coupon: order.coupon } : {}),
      items: order.items,
    }).then((sent) => {
      if (!sent) return;
      try {
        localStorage.setItem(key, "1");
      } catch {}
    });
  }, [order.number]); // eslint-disable-line react-hooks/exhaustive-deps -- once per order
  return null;
}
