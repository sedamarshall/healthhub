// Unit tests for prices, stock rules, phone numbers, search and the scroll lock. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { canPurchase, effectivePrice, kes, maxQty, normalizeKenyanPhone, saleActive } from "../../src/lib/utils";
import { pageParam, pickSort, searchScore, searchWhere, SORTS } from "../../src/lib/catalog";
import { lockScroll } from "../../src/lib/scroll-lock";

const DAY = 86_400_000;
const base = { price: 1000, salePrice: null as number | null, saleStartsAt: null as Date | null, saleEndsAt: null as Date | null };

test("prices: sale price applies only while the sale runs and is lower than the price", () => {
  const now = new Date();
  assert.equal(effectivePrice(base), 1000);
  assert.equal(effectivePrice({ ...base, salePrice: 800 }), 800);
  assert.equal(effectivePrice({ ...base, salePrice: 1200 }), 1000, "a 'sale' above the price is ignored");
  assert.equal(effectivePrice({ ...base, salePrice: 0 }), 1000);
  assert.equal(effectivePrice({ ...base, salePrice: 800, saleStartsAt: new Date(now.getTime() + DAY) }), 1000, "not started");
  assert.equal(effectivePrice({ ...base, salePrice: 800, saleEndsAt: new Date(now.getTime() - DAY) }), 1000, "ended");
  assert.equal(saleActive({ ...base, salePrice: 800, saleStartsAt: new Date(now.getTime() - DAY), saleEndsAt: new Date(now.getTime() + DAY) }), true);
});

test("stock: what can be bought, and how many", () => {
  const p = { status: "active", stockStatus: "in_stock", stockQty: 3, price: 100 };
  assert.equal(canPurchase(p), true);
  assert.equal(canPurchase({ ...p, stockQty: 0 }), false);
  assert.equal(canPurchase({ ...p, stockStatus: "out_of_stock" }), false);
  assert.equal(canPurchase({ ...p, status: "draft" }), false);
  assert.equal(canPurchase({ ...p, price: 0 }), false, "free/unpriced items can't be bought");
  assert.equal(canPurchase({ ...p, stockStatus: "special_order", stockQty: 0 }), true);
  assert.equal(maxQty({ stockStatus: "in_stock", stockQty: 3 }), 3);
  assert.equal(maxQty({ stockStatus: "in_stock", stockQty: 500 }), 20, "capped at 20 per order line");
  assert.equal(maxQty({ stockStatus: "in_stock", stockQty: -2 }), 0);
});

test("money is shown as whole shillings", () => {
  assert.equal(kes(1650), "KES 1,650");
  assert.equal(kes(0), "KES 0");
});

test("phones: Kenyan numbers are normalised, others rejected", () => {
  assert.equal(normalizeKenyanPhone("0712 345 678"), "254712345678");
  assert.equal(normalizeKenyanPhone("+254 712 345 678"), "254712345678");
  assert.equal(normalizeKenyanPhone("712345678"), "254712345678");
  assert.equal(normalizeKenyanPhone("0112345678"), "254112345678");
  assert.equal(normalizeKenyanPhone("12345"), null);
  assert.equal(normalizeKenyanPhone(""), null);
});

test("search: single letters never scan the whole catalogue", () => {
  assert.deepEqual(searchWhere("a"), { id: -1 });
  assert.deepEqual(searchWhere("  x  y "), { id: -1 });
  const w = searchWhere("vitamin c") as { AND: unknown[] };
  assert.equal(w.AND.length, 1, "'c' is ignored, 'vitamin' kept");
  const many = searchWhere("one two three four five six seven eight") as { AND: unknown[] };
  assert.equal(many.AND.length, 6, "at most 6 words");
});

test("search: best matches rank first", () => {
  const q = "vitamin c";
  const exact = searchScore({ name: "Vitamin C 1000mg Tablets", brand: null }, q);
  const inside = searchScore({ name: "Multivitamin with Vitamin C and Zinc", brand: null }, q);
  const loose = searchScore({ name: "Vitamin B Complex", brand: null }, q);
  assert.ok(exact > inside && inside > loose, `${exact} > ${inside} > ${loose}`);
});

test("scroll lock: stacked overlays restore scrolling only when the last closes", () => {
  const body = { style: { overflow: "auto" } };
  (globalThis as unknown as { document: unknown }).document = { body };
  const a = lockScroll();
  const b = lockScroll();
  assert.equal(body.style.overflow, "hidden");
  a(); // closed out of order
  assert.equal(body.style.overflow, "hidden", "still one overlay open");
  a(); // double close is harmless
  b();
  assert.equal(body.style.overflow, "auto");
});

test("address bar: odd ?sort and ?page values fall back instead of crashing the page", () => {
  assert.equal(pickSort("newest"), SORTS.newest);
  for (const bad of [undefined, "", "constructor", "__proto__", "toString", "nope"]) assert.equal(pickSort(bad), SORTS.popular, String(bad));
  assert.equal(pageParam("3"), 3);
  for (const bad of [undefined, "", "0", "-2", "abc", "1e400", "NaN"]) assert.equal(pageParam(bad), 1, String(bad));
  assert.equal(pageParam("2.7"), 2);
  assert.equal(pageParam("999999999"), 10_000);
});
