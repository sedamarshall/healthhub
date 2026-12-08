import "server-only";
import { prisma } from "./db";
import { notifyOrder, notifyStaffAttention } from "./notify";

/** Add a line to an order's notes (staff see them on the order page). */
const withNote = (notes: string | null, note: string) => (notes ? `${notes}\n${note}` : note);

/**
 * Mark a payment (and its order) as paid. Idempotent: callbacks can arrive more than once.
 * Stock is deducted here, in the same transaction.
 * Only an order still waiting for payment moves on to Processing. A payment for an order that was
 * cancelled meanwhile, or a second payment for an already paid order, is recorded and flagged for a
 * refund instead of silently reopening the order or being ignored.
 */
export async function markPaymentPaid(reference: string, info: { receipt?: string | null; amount?: number | null; message?: string; raw?: unknown }) {
  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { reference }, include: { order: { include: { items: true } } } });
    if (!payment) return { ok: false, reason: "unknown payment" };
    if (payment.status === "paid") return { ok: true, already: true };
    if (info.amount != null && info.amount < payment.amount) {
      await tx.payment.update({ where: { id: payment.id }, data: { status: "failed", message: `Amount mismatch: got ${info.amount}`, raw: JSON.stringify(info.raw ?? null) } });
      return { ok: false, reason: "amount mismatch" };
    }
    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "paid", receipt: info.receipt ?? null, message: info.message ?? null, raw: JSON.stringify(info.raw ?? null) },
    });
    const order = payment.order;
    const ref = `${reference}${info.receipt ? `, receipt ${info.receipt}` : ""}`;

    if (order.paymentStatus === "paid") {
      const note = `⚠ Paid twice: a second payment (${ref}) came in for this already-paid order. Refund it.`;
      await tx.order.update({ where: { id: order.id }, data: { notes: withNote(order.notes, note) } });
      return { ok: true, attention: { orderId: order.id, note } };
    }
    if (order.status !== "pending_payment") {
      // e.g. staff cancelled the order while the customer was still on the iPay page
      const note = `⚠ Payment received after the order was ${order.status === "cancelled" ? "cancelled" : `moved to "${order.status}"`} (${ref}). Refund the customer or reopen the order.`;
      await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "paid", paidAt: new Date(), notes: withNote(order.notes, note) } });
      return { ok: true, attention: { orderId: order.id, note } };
    }

    // The normal case: the order is paid and goes straight to Processing (ready to be packed).
    const moved = await tx.order.updateMany({ where: { id: order.id, status: "pending_payment", paymentStatus: { not: "paid" } }, data: { paymentStatus: "paid", status: "processing", paidAt: new Date() } });
    if (!moved.count) return { ok: true, already: true }; // another callback got here first
    if (order.couponCode) await tx.coupon.updateMany({ where: { code: order.couponCode }, data: { used: { increment: 1 } } });
    const short: string[] = [];
    for (const item of order.items) {
      if (!item.productId) continue;
      const product = await tx.product.findUnique({ where: { id: item.productId }, select: { id: true, name: true, stockQty: true, stockStatus: true } });
      if (!product) continue;
      // Two customers can pay for the last unit at the same time: the payment still counts, but flag the order.
      if (product.stockStatus === "in_stock" && product.stockQty < item.qty) short.push(`${product.name} (needed ${item.qty}, had ${product.stockQty})`);
      const newQty = Math.max(0, product.stockQty - item.qty);
      await tx.product.update({
        where: { id: product.id },
        data: { stockQty: newQty, ...(product.stockStatus === "in_stock" && newQty === 0 ? { stockStatus: "out_of_stock" } : {}) },
      });
      await tx.stockMovement.create({ data: { productId: product.id, delta: -item.qty, reason: "sale", orderId: order.id } });
    }
    if (short.length) {
      const note = `⚠ Not enough stock when paid: ${short.join("; ")}. Restock or contact the customer.`;
      await tx.order.update({ where: { id: order.id }, data: { notes: withNote(order.notes, note) } });
    }
    return { ok: true, orderId: order.id };
  });
  if ("orderId" in result && result.orderId) notifyOrder(result.orderId, "paid");
  if ("attention" in result && result.attention) notifyStaffAttention(result.attention.orderId, result.attention.note);
  return result;
}

export async function markPaymentFailed(reference: string, message: string, raw?: unknown) {
  const orderId = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { reference } });
    if (!payment || payment.status !== "pending") return null;
    await tx.payment.update({ where: { id: payment.id }, data: { status: "failed", message, raw: JSON.stringify(raw ?? null) } });
    const r = await tx.order.updateMany({ where: { id: payment.orderId, paymentStatus: "pending" }, data: { paymentStatus: "failed" } });
    return r.count ? payment.orderId : null;
  });
  if (orderId) notifyOrder(orderId, "payment_failed", { note: message });
}

/** Put stock back when a paid order is cancelled (all items or none). */
export async function restockOrder(orderId: number, userEmail: string) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order || order.paymentStatus !== "paid") return;
    for (const item of order.items) {
      if (!item.productId) continue;
      const p = await tx.product.update({ where: { id: item.productId }, data: { stockQty: { increment: item.qty } } });
      // it was marked out of stock when this order took the last units
      if (p.stockStatus === "out_of_stock" && p.stockQty - item.qty <= 0 && p.stockQty > 0) await tx.product.update({ where: { id: p.id }, data: { stockStatus: "in_stock" } });
      await tx.stockMovement.create({ data: { productId: item.productId, delta: item.qty, reason: "cancel", orderId, userEmail } });
    }
  });
}

export function canPayOrder(o: { status: string; paymentStatus: string; rxStatus: string }) {
  return o.status === "pending_payment" && o.paymentStatus !== "paid" && (o.rxStatus === "not_required" || o.rxStatus === "approved");
}
