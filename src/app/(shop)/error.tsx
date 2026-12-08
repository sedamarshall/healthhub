"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Shown instead of a blank error screen when something fails on a shop page (e.g. the database is busy). */
export default function ShopError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="container-x py-6">
      <div className="mx-auto max-w-xl py-12 text-center">
        <h1 className="font-heading text-3xl font-bold text-ink">Something went wrong</h1>
        <p className="mt-3 text-muted">Sorry, this page didn&apos;t load properly. Please try again. Your cart is safe. If it keeps happening, call or WhatsApp us and we&apos;ll help you order.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={reset} className="inline-flex h-12 items-center rounded-full bg-brand-600 px-8 font-semibold text-white hover:bg-brand-700">Try again</button>
          <Link href="/" className="inline-flex h-12 items-center rounded-full border border-line px-8 font-semibold hover:border-brand-600 hover:text-brand-600">Back To Home</Link>
        </div>
        {error.digest && <p className="mt-6 text-xs text-faint">Error reference: {error.digest}</p>}
      </div>
    </div>
  );
}
