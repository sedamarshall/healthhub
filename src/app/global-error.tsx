"use client";

/** Last-resort error page (when even the main layout fails). Plain HTML, no site styles needed. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center", margin: 0, textAlign: "center", padding: 24 }}>
        <div>
          <h1 style={{ fontSize: 28 }}>Health Hub Chemist</h1>
          <p>Sorry, something went wrong. Please try again in a moment.</p>
          <p style={{ display: "flex", gap: 12, justifyContent: "center" }}>
            <button type="button" onClick={reset} style={{ padding: "10px 22px", borderRadius: 999, border: 0, background: "#a10fe4", color: "#fff", fontWeight: 600, cursor: "pointer" }}>Try again</button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ padding: "10px 22px", borderRadius: 999, border: "1px solid #ccc", color: "inherit", textDecoration: "none", fontWeight: 600 }}>Home</a>
          </p>
        </div>
      </body>
    </html>
  );
}
