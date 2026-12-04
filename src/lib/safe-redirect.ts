/**
 * Where to go after signing in: only paths on this site. Rejects "//evil.com" and "/\evil.com" (browsers
 * treat a backslash like a slash, so that also means another site), plus any backslash, space or control character.
 */
export function safeNext(n: unknown, fallback: string): string {
  const s = typeof n === "string" ? n : "";
  const bad = !s.startsWith("/") || s.startsWith("//") || s.includes("\\") || [...s].some((c) => c.charCodeAt(0) <= 32);
  return bad ? fallback : s;
}
