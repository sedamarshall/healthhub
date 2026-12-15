"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { RxPrompt } from "./RxPrompt";
import { openCartDrawer } from "./CartDrawer";
import { useCartCount, useReloadOnPage } from "@/lib/cart-store";
import { GridViewIcon, Home01Icon, PrescriptionIcon, ShoppingCart01Icon, UserCircleIcon } from "@hugeicons/core-free-icons";

/**
 * Mobile bottom bar: Home · Categories · Prescription (raised, in the middle) · Profile (or Log In) · Cart.
 * "Prescription" opens the upload / call panel; "Cart" opens the cart drawer and shows the item count.
 */
export function BottomNav({ signedIn, cartCount: serverCount, phone, whatsapp }: { signedIn: boolean; cartCount: number; phone: string; whatsapp?: string }) {
  const path = usePathname();
  useReloadOnPage(path);
  const cartCount = useCartCount(serverCount);
  const inAccount = path === "/account" || path === "/wishlist" || path.startsWith("/order") || path === "/track-order" || ["/login", "/register", "/forgot-password", "/reset-password"].includes(path);
  const items: { href: string; label: string; icon: IconSvgElement; on: boolean }[] = [
    { href: "/", label: "Home", icon: Home01Icon, on: path === "/" },
    { href: "/categories", label: "Categories", icon: GridViewIcon, on: path.startsWith("/categories") || path.startsWith("/c/") },
    { href: "/prescription", label: "Prescription", icon: PrescriptionIcon, on: path === "/prescription" },
    { href: signedIn ? "/account" : "/login", label: signedIn ? "Profile" : "Log In", icon: UserCircleIcon, on: inAccount },
    { href: "/cart", label: "Cart", icon: ShoppingCart01Icon, on: path === "/cart" },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 rounded-t-[28px] border-t border-[#efe9f3] bg-white px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-10px_30px_rgba(48,12,80,0.12)] lg:hidden" aria-label="Quick links">
      {items.map((i) => {
        const rx = i.href === "/prescription";
        const cls = `group flex min-w-0 flex-col items-center gap-0.5 text-[11px] font-medium leading-4 transition-colors min-[400px]:text-xs ${i.on || rx ? "text-brand-700" : "text-muted"} ${i.on ? "font-semibold" : ""}`;
        const inner = rx ? (
          <>
            {/* The pharmacy's signature action: a raised round button in the middle of the bar. */}
            {/* 42px (3/4 of the old 56px). The -12px lift keeps its label on the same line as the other four. */}
            <span className="-mt-3 mb-0.5 flex size-[42px] items-center justify-center rounded-full bg-brand-600 text-white shadow-[0_6px_14px_rgba(161,15,228,0.34)] ring-[3px] ring-white transition-transform group-active:scale-95">
              <HugeiconsIcon icon={i.icon} size={20} strokeWidth={1.8} />
            </span>
            <span className="truncate">{i.label}</span>
          </>
        ) : (
          <>
            <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${i.on ? "bg-brand-100 text-brand-700" : "text-ink group-active:bg-well"}`}>
              <HugeiconsIcon icon={i.icon} size={22} strokeWidth={i.on ? 2 : 1.6} />
            </span>
            <span className="truncate">{i.label}</span>
          </>
        );
        if (i.href === "/cart") {
          return (
            <button key={i.label} type="button" onClick={openCartDrawer} aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`} className={cls}>
              <span className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-colors ${i.on ? "bg-brand-100 text-brand-700" : "text-ink group-active:bg-well"}`}>
                <HugeiconsIcon icon={i.icon} size={22} strokeWidth={i.on ? 2 : 1.6} />
                {cartCount > 0 && <span className="absolute right-2 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-sale px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">{cartCount > 99 ? "99+" : cartCount}</span>}
              </span>
              <span className="truncate">{i.label}</span>
            </button>
          );
        }
        // Prescription opens the same upload / call panel as the desktop header button.
        if (rx) return <RxPrompt key={i.label} phone={phone} whatsapp={whatsapp} className={cls}>{inner}</RxPrompt>;
        return (
          <Link key={i.label} href={i.href} aria-current={i.on ? "page" : undefined} className={cls}>
            {inner}
          </Link>
        );
      })}
    </nav>
  );
}
