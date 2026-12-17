"use client";

import { useState } from "react";
import type { PickedProduct } from "../actions-search";
import { ProductPicker } from "../ui/ProductPicker";

type Row = { key: number; slug: string; product: PickedProduct | null };
type Option = { slug: string; name: string; depth: number };

/**
 * "Shop by Category" tiles on the home page: which categories show, in what order, and which product's
 * photo each tile uses. Submits the list as JSON in one hidden field (setting "homeTiles").
 */
export function TilesEditor({ name, initial, categories }: { name: string; initial: { slug: string; product: PickedProduct | null }[]; categories: Option[] }) {
  const [rows, setRows] = useState<Row[]>(() => initial.map((r, i) => ({ ...r, key: i })));
  const [next, setNext] = useState(initial.length);
  const update = (key: number, patch: Partial<Row>) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (i: number, by: number) =>
    setRows((list) => {
      const j = i + by;
      if (j < 0 || j >= list.length) return list;
      const copy = [...list];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  const value = JSON.stringify(rows.filter((r) => r.slug).map((r) => ({ slug: r.slug, sku: r.product?.sku ?? "" })));
  const btn = "flex h-8 w-8 items-center justify-center rounded-lg text-[#637381] hover:bg-[#f4f6f8] disabled:opacity-30";

  return (
    <div>
      <input type="hidden" name={name} value={value} />
      <ol className="space-y-3">
        {rows.map((r, i) => (
          <li key={r.key} className="grid items-start gap-3 rounded-2xl border border-[rgba(145,158,171,0.2)] p-3 md:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1.6fr)_auto]">
            <span className="flex h-12 items-center justify-center text-sm font-bold text-[#919eab]">{i + 1}</span>
            <select
              value={r.slug}
              onChange={(e) => update(r.key, { slug: e.target.value })}
              aria-label={`Tile ${i + 1} category`}
              className="h-12 rounded-full border border-[rgba(145,158,171,0.2)] bg-transparent px-4 text-sm outline-none focus:border-[#a10fe4]"
            >
              <option value="">Choose a category</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>{"\u00a0\u00a0".repeat(c.depth) + c.name}</option>
              ))}
            </select>
            <ProductPicker
              initial={r.product ? [r.product] : []}
              max={1}
              note={r.product ? null : "Optional: the product whose photo this tile shows. Empty = picked automatically."}
              onChange={(list) => update(r.key, { product: list[0] ?? null })}
            />
            <div className="flex gap-1 md:pt-2">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className={btn}>↑</button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move down" className={btn}>↓</button>
              <button type="button" onClick={() => setRows((l) => l.filter((x) => x.key !== r.key))} aria-label="Remove tile" className={`${btn} hover:text-[#cb0233]`}>×</button>
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => { setRows((l) => [...l, { key: next, slug: "", product: null }]); setNext(next + 1); }}
        className="mt-3 inline-flex h-9 items-center rounded-full px-4 text-sm font-bold text-[#a10fe4] shadow-[0_0_0_1px_rgba(161,15,228,0.4)] hover:bg-[#f9f0fd]"
      >
        + Add tile
      </button>
    </div>
  );
}
