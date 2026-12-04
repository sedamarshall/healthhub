// Unit tests for the security-critical helpers. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { SignJWT } from "jose";
import { safeNext } from "../../src/lib/safe-redirect";
import { signSession, verifySession, sessionSeconds } from "../../src/lib/session";
import { sniffType } from "../../src/lib/uploads";

test("safeNext: keeps same-site paths", () => {
  assert.equal(safeNext("/account", "/x"), "/account");
  assert.equal(safeNext("/admin/orders?status=processing", "/x"), "/admin/orders?status=processing");
});

test("safeNext: blocks off-site and malformed redirects", () => {
  for (const bad of ["//evil.com", "/\\evil.com", "/\\/evil.com", "https://evil.com", "evil.com", "/a b", "/x\ny", "/\tx", "", null, undefined, 42]) {
    assert.equal(safeNext(bad, "/fallback"), "/fallback", `should block ${JSON.stringify(bad)}`);
  }
});

test("session: a signed token round-trips", async () => {
  const token = await signSession({ uid: 7, role: "customer", name: "Test", email: "t@example.test", sv: 3 });
  const s = await verifySession(token);
  assert.deepEqual(s, { uid: 7, role: "customer", name: "Test", email: "t@example.test", sv: 3 });
});

test("session: tampered or foreign-key tokens are rejected", async () => {
  const token = await signSession({ uid: 7, role: "customer", name: "Test", email: "t@example.test", sv: 0 });
  // Flip the payload to claim admin, keep the old signature.
  const [h, , sig] = token.split(".");
  const forgedPayload = Buffer.from(JSON.stringify({ uid: 7, role: "admin", name: "Test", email: "t@example.test", sv: 0 })).toString("base64url");
  assert.equal(await verifySession(`${h}.${forgedPayload}.${sig}`), null);
  // Signed with some other secret.
  const other = await new SignJWT({ uid: 1, role: "admin", name: "x", email: "x" }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(new TextEncoder().encode("not-the-real-secret-not-the-real-secret"));
  assert.equal(await verifySession(other), null);
  assert.equal(await verifySession("garbage"), null);
  assert.equal(await verifySession(undefined), null);
});

test("session: staff sessions are short, customer sessions long", () => {
  assert.equal(sessionSeconds("admin"), 12 * 3600);
  assert.equal(sessionSeconds("pharmacist"), 12 * 3600);
  assert.equal(sessionSeconds("customer"), 30 * 24 * 3600);
});

test("uploads: file type comes from the bytes, not the name or claimed type", () => {
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.from([0, 0, 0, 0]), Buffer.from("WEBP")]);
  const pdf = Buffer.from("%PDF-1.7\n%....");
  const html = Buffer.from("<html><script>alert(1)</script></html>");
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>');
  assert.equal(sniffType(jpg), "image/jpeg");
  assert.equal(sniffType(png), "image/png");
  assert.equal(sniffType(webp), "image/webp");
  assert.equal(sniffType(pdf), "application/pdf");
  assert.equal(sniffType(html), null);
  assert.equal(sniffType(svg), null);
  assert.equal(sniffType(Buffer.alloc(3)), null);
});
