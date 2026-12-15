"use client";

import { useEffect, useSyncExternalStore } from "react";
import { loadCartSummary, type CartLine, type CartSummary } from "@/app/actions/cart";

/**
 * One shared copy of the cart for every "− 1 +" stepper on the page (product cards), so a page of 24
 * cards asks the server once, not 24 times. Reloaded when a new page's cards appear and whenever
 * something changes the cart (CART_CHANGED, sent by the drawer, search window, cart page and cards).
 */
export const CART_CHANGED = "hh:cart-changed";

let state: CartSummary | null = null;
let loadedAt = 0;
let inFlight: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function reloadCart(): Promise<void> {
  inFlight ??= loadCartSummary()
    .then((s) => { state = s; loadedAt = Date.now(); emit(); })
    .catch(() => {})
    .finally(() => { inFlight = null; });
  return inFlight;
}

/** Show a quantity change straight away, before the server confirms it. */
export function setLineLocally(productId: number, line: CartLine | null) {
  if (!state) return;
  const count = state.count - (state.lines[productId]?.qty ?? 0) + (line?.qty ?? 0);
  const lines = { ...state.lines };
  if (line) lines[productId] = line;
  else delete lines[productId];
  state = { ...state, count, lines };
  emit();
}

function subscribe(cb: () => void) {
  if (!listeners.size) window.addEventListener(CART_CHANGED, reloadCart);
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
    if (!listeners.size) window.removeEventListener(CART_CHANGED, reloadCart);
  };
}

/** Items in the cart: the shared copy once loaded (changes instantly), else the server's count. */
export function useCartCount(serverCount: number): number {
  return useSyncExternalStore(subscribe, () => state?.count ?? serverCount, () => serverCount);
}

/** Refresh the shared copy on page changes too (e.g. placing an order empties the cart). */
export function useReloadOnPage(path: string) {
  useEffect(() => { if (Date.now() - loadedAt > 2000) reloadCart(); }, [path]);
}

/** The whole cart (count, total, lines) for the search window; refreshed each time it opens. */
export function useCartSummary(open: boolean): CartSummary | null {
  const s = useSyncExternalStore(subscribe, () => state, () => null);
  useEffect(() => { if (open) reloadCart(); }, [open]);
  return s;
}

/** This product's cart line (null when it isn't in the cart, or before the cart has loaded). */
export function useCartLine(productId: number): CartLine | null {
  const line = useSyncExternalStore(subscribe, () => state?.lines[productId] ?? null, () => null);
  useEffect(() => {
    // A page of new cards: refresh once (the 2 s window lets all the cards share one request).
    if (Date.now() - loadedAt > 2000) reloadCart();
  }, []);
  return line;
}
