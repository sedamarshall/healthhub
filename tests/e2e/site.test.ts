// End-to-end checks against a running build (read-only: nothing is created or changed).
//   NEXT_DIST_DIR=.next-audit npm run build && npx next start -p 3002   (with the same env)
//   E2E_BASE=http://localhost:3002 npm run test:e2e
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { signSession } from "../../src/lib/session";

const BASE = process.env.E2E_BASE ?? "http://localhost:3002";
const prisma = new PrismaClient();
after(() => prisma.$disconnect());

const get = (path: string, cookie?: string) => fetch(BASE + path, { redirect: "manual", headers: cookie ? { cookie: `hh_session=${cookie}` } : {} });

async function adminToken() {
  const a = await prisma.user.findFirst({ where: { role: "admin", isActive: true }, select: { id: true, name: true, email: true, sessionVersion: true } });
  assert.ok(a, "needs an active admin user in the local database");
  return signSession({ uid: a.id, role: "admin", name: a.name, email: a.email, sv: a.sessionVersion });
}

test("shop pages load", async () => {
  for (const p of ["/", "/search?q=panadol", "/categories", "/cart", "/contact", "/login", "/register", "/track-order", "/wishlist", "/signin", "/robots.txt", "/sitemap.xml"]) {
    const r = await get(p);
    assert.equal(r.status, 200, `${p} → ${r.status}`);
  }
});

test("unknown product and category give 404, not an error", async () => {
  assert.equal((await get("/p/this-product-does-not-exist")).status, 404);
  assert.equal((await get("/c/this-category-does-not-exist")).status, 404);
});

test("guests cannot reach the admin, accounts or private files", async () => {
  for (const p of ["/admin", "/admin/orders", "/admin/users", "/admin/export/customers", "/admin/email-preview/placed", "/account"]) {
    const r = await get(p);
    assert.equal(r.status, 307, `${p} → ${r.status}`);
    assert.match(r.headers.get("location") ?? "", /\/(signin|login)/);
  }
  const rx = await get("/api/admin/prescriptions/1");
  assert.ok([401, 403, 404].includes(rx.status), `prescription download → ${rx.status}`);
});

test("forged or stale admin cookies are refused", async () => {
  const forged = await signSession({ uid: 1, role: "admin", name: "x", email: "x", sv: 0 }).then((t) => t.slice(0, -4) + "AAAA");
  assert.equal((await get("/admin", forged)).status, 307);
  const a = await prisma.user.findFirst({ where: { role: "admin" }, select: { id: true, name: true, email: true, sessionVersion: true } });
  const stale = await signSession({ uid: a!.id, role: "admin", name: a!.name, email: a!.email, sv: a!.sessionVersion + 1 });
  assert.equal((await get("/admin", stale)).status, 307, "a token from an older session version is dead");
  const demoted = await signSession({ uid: a!.id, role: "customer", name: a!.name, email: a!.email, sv: a!.sessionVersion });
  assert.equal((await get("/admin", demoted)).status, 307, "a customer token cannot open the admin");
});

test("admin pages load for a signed-in admin", async () => {
  const t = await adminToken();
  for (const p of ["/admin", "/admin/orders", "/admin/products", "/admin/products/new", "/admin/customers", "/admin/settings/general", "/admin/reports/sales", "/admin/export/orders"]) {
    const r = await get(p, t);
    assert.equal(r.status, 200, `${p} → ${r.status}`);
  }
});

test("security headers are sent", async () => {
  const r = await get("/");
  assert.match(r.headers.get("content-security-policy") ?? "", /frame-ancestors 'self'/);
  assert.match(r.headers.get("content-security-policy") ?? "", /object-src 'none'/);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal(r.headers.get("x-frame-options"), "SAMEORIGIN");
  assert.equal(r.headers.get("x-powered-by"), null);
});

test("search: odd input never crashes, single letters return nothing", async () => {
  assert.equal((await get("/search?q=a&q=b")).status, 200, "repeated q");
  assert.equal((await get("/search?q=%25%25")).status, 200);
  const one = await (await get("/api/search?q=a")).json();
  assert.equal(Array.isArray(one.items) ? one.items.length : 0, 0);
  const res = await (await get("/api/search?q=panadol")).json();
  assert.ok(res.total > 0 && res.items.length > 0, "real searches still work");
});

test("public product data exposes nothing private", async () => {
  const draft = await prisma.product.findFirst({ where: { status: { not: "active" } }, select: { slug: true } });
  if (draft) assert.equal((await get(`/api/products/${draft.slug}/quick-view`)).status, 404, "drafts are not public");
  const big = await prisma.product.findFirst({ where: { status: "active", stockStatus: "in_stock", stockQty: { gt: 5 } }, select: { slug: true } });
  const qv = await (await get(`/api/products/${big!.slug}/quick-view`)).json();
  assert.equal(qv.stockQty, null, "exact stock levels above 5 are not public");
  for (const k of ["descriptionHtml", "legacyId", "needsReview", "metaTitle", "createdAt"]) assert.ok(!(k in qv), `no ${k}`);
  const s = await (await get("/api/search?q=panadol")).json();
  for (const k of ["stockQty", "descriptionHtml", "status"]) assert.ok(!(k in s.items[0]), `search hides ${k}`);
});

test("links and callbacks can't be forged", async () => {
  const link = await get("/api/link-orders?t=forged.token.value");
  assert.match(link.headers.get("location") ?? "", /linked=invalid/);
  const cb = await get("/api/ipay/callback?ivm=NOT-A-REAL-REF&status=aei7p7yrx4ae34");
  assert.equal(cb.status, 307);
  assert.equal(new URL(cb.headers.get("location")!).pathname, "/", "unknown payment goes home, nothing is marked paid");
});
