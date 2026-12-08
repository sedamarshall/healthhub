"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

type C = { id: number; name: string; slug: string; summary: string; image: string | null; ownImage?: boolean; count: number };

/** The /conditions grid with an instant search box. */
export function ConditionGrid({ conditions }: { conditions: C[] }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = needle ? conditions.filter((c) => `${c.name} ${c.summary}`.toLowerCase().includes(needle)) : conditions;
  if (!conditions.length) {
    return (
      <p className="rounded-2xl border border-line p-10 text-center text-muted">
        Conditions are coming soon. Meanwhile, <Link href="/search" className="font-semibold text-brand-600">browse all products</Link> or ask one of our pharmacists for advice.
      </p>
    );
  }
  return (
    <>
      <div className="mx-auto mb-8 max-w-md">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search conditions, e.g. ulcers, acne, cough"
          aria-label="Search conditions"
          className="h-12 w-full rounded-full border border-line bg-white px-5 text-[15px] outline-none focus:border-brand-600"
        />
      </div>
      {shown.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
          {shown.map((c) => (
            <li key={c.id}>
              <Link href={`/conditions/${c.slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:border-brand-600 hover:shadow-[0_8px_20px_rgba(161,15,228,0.12)]">
                <div className="relative aspect-[4/3] bg-brand-50">
                  {c.image && <Image src={c.image} alt="" fill sizes="(max-width: 640px) 45vw, 240px" className={`transition duration-300 group-hover:scale-105 ${c.ownImage ? "object-cover" : "object-contain p-4"}`} />}
                </div>
                <div className="flex flex-1 flex-col p-3 sm:p-4">
                  <p className="font-heading text-[15px] font-bold leading-snug text-ink group-hover:text-brand-600 sm:text-base">{c.name}</p>
                  {c.summary && <p className="mt-1 line-clamp-2 text-xs text-muted sm:text-sm">{c.summary}</p>}
                  <p className="mt-auto pt-2 text-xs font-semibold text-brand-700">{c.count.toLocaleString()} product{c.count === 1 ? "" : "s"}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-line p-10 text-center text-muted">No condition matches &ldquo;{q}&rdquo;. Try another word, or <Link href={`/search?q=${encodeURIComponent(q)}`} className="font-semibold text-brand-600">search all products</Link>.</p>
      )}
    </>
  );
}
