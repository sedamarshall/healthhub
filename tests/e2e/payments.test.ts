// Payment edge cases against the local database, through the real payment code.
// Creates a throwaway product + orders and removes them afterwards. Run: npm run test:e2e
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { markPaymentFailed, markPaymentPaid, restockOrder } from "../../src/lib/orders";

const prisma = new PrismaClient();
const tag = `ZZTEST-${randomBytes(3).toString("hex").toUpperCase()}`;
let productId = 0;

before(async () => {
  const p = await prisma.product.create({ data: { name: `${tag} test product`, slug: tag.toLowerCase(), sku: tag, price: 500, stockQty: 10, stockStatus: "in_stock", status: "draft" } });
  productId = p.id;
});

after(async () => {
  const orders = await prisma.order.findMany({ where: { number: { startsWith: tag } }, select: { id: true } });
  const ids = orders.map((o) => o.id);
  await prisma.stockMovement.deleteMany({ where: { OR: [{ orderId: { in: ids } }, { productId }] } });
  await prisma.payment.deleteMany({ where: { orderId: { in: ids } } });
  await prisma.orderItem.deleteMany({ where: { orderId: { in: ids } } });
  await prisma.order.deleteMany({ where: { id: { in: ids } } });
  await prisma.product.delete({ where: { id: productId } });
  await prisma.$disconnect();
});

let n = 0;
async function newOrder(qty = 2) {
  const number = `${tag}-${++n}`;
  const order = await prisma.order.create({
    data: {
      number, accessToken: randomBytes(16).toString("hex"), name: "Test Buyer", email: "buyer@example.test", phone: "254700000000",
      county: "Nairobi", town: "Nairobi", address: "Test", deliveryZone: "Test", subtotal: 500 * qty, discount: 0, deliveryFee: 0, total: 500 * qty,
      status: "pending_payment", paymentStatus: "pending", rxStatus: "not_required",
      items: { create: [{ productId, name: "Test", sku: tag, price: 500, qty }] },
    },
  });
  const pay = async () => {
    const reference = `${number}-${randomBytes(3).toString("hex")}`;
    await prisma.payment.create({ data: { orderId: order.id, provider: "ipay", amount: order.total, reference } });
    return reference;
  };
  return { order, pay };
}
const stock = async () => (await prisma.product.findUniqueOrThrow({ where: { id: productId } })).stockQty;
const reload = (id: number) => prisma.order.findUniqueOrThrow({ where: { id } });

test("normal payment: order → Processing, stock taken once, repeat callback ignored", async () => {
  const { order, pay } = await newOrder(2);
  const ref = await pay();
  const before = await stock();
  await markPaymentPaid(ref, { amount: order.total, receipt: "R1" });
  await markPaymentPaid(ref, { amount: order.total, receipt: "R1" }); // iPay calls back twice
  const o = await reload(order.id);
  assert.equal(o.status, "processing");
  assert.equal(o.paymentStatus, "paid");
  assert.equal(await stock(), before - 2, "stock deducted exactly once");
});

test("short payment is refused", async () => {
  const { order, pay } = await newOrder(1);
  const ref = await pay();
  const r = await markPaymentPaid(ref, { amount: order.total - 1 });
  assert.equal(r.ok, false);
  assert.equal((await reload(order.id)).status, "pending_payment");
});

test("paid after cancelling: order stays cancelled, no stock taken, flagged for refund", async () => {
  const { order, pay } = await newOrder(2);
  const ref = await pay();
  await prisma.order.update({ where: { id: order.id }, data: { status: "cancelled" } }); // staff cancels while the customer is on iPay
  const before = await stock();
  await markPaymentPaid(ref, { amount: order.total, receipt: "LATE1" });
  const o = await reload(order.id);
  assert.equal(o.status, "cancelled", "not silently reopened");
  assert.equal(o.paymentStatus, "paid", "the money is on record");
  assert.match(o.notes ?? "", /after the order was cancelled/);
  assert.equal(await stock(), before, "no stock taken for a cancelled order");
});

test("paid twice: second payment is recorded and flagged, not ignored", async () => {
  const { order, pay } = await newOrder(1);
  const first = await pay();
  const second = await pay(); // two iPay tabs
  await markPaymentPaid(first, { amount: order.total });
  const afterFirst = await stock();
  await markPaymentPaid(second, { amount: order.total, receipt: "DUP2" });
  const o = await reload(order.id);
  assert.match(o.notes ?? "", /Paid twice/);
  assert.equal(await stock(), afterFirst, "stock not taken a second time");
  assert.equal((await prisma.payment.findUniqueOrThrow({ where: { reference: second } })).status, "paid");
});

test("failed payment marks the order failed; restock puts paid stock back once", async () => {
  const { order, pay } = await newOrder(1);
  const ref = await pay();
  await markPaymentFailed(ref, "Payment was not completed");
  assert.equal((await reload(order.id)).paymentStatus, "failed");

  const paid = await newOrder(3);
  const pref = await paid.pay();
  await markPaymentPaid(pref, { amount: paid.order.total });
  const s = await stock();
  await restockOrder(paid.order.id, "test@example.test");
  assert.equal(await stock(), s + 3);
});
