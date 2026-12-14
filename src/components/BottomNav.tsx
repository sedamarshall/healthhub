"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { RxPrompt } from "./RxPrompt";
import { FavouriteIcon, Home01Icon, PackageMovingIcon, PrescriptionIcon, UserCircleIcon } from "@hugeicons/core-free-icons";

/**
 * Mobile bottom bar, same icons as the reference storefront (Hugeicons stroke: home-01,
 * package-moving, prescription, favourite, user-circle). "Prescription" opens the upload page. "My Order" goes to your orders (or Track Order when
 * you're not signed in); "My Account" goes to your account dashboard (or Log in).
 */
export function BottomNav({ signedIn, phone, whatsapp }: { signedIn: boolean; phone: string; whatsapp?: string }) {
  const path = usePathname();
  const tab = useSearchParams().get("tab");
  const inOrders = (path === "/account" && tab === "orders") || path.startsWith("/order") || path === "/track-order";
  const inAccount = (path === "/account" && tab !== "orders" && tab !== "wishlist") || ["/login", "/register", "/forgot-password", "/reset-password"].includes(path);
  const items: { href: string; label: string; icon: IconSvgElement; on: boolean }[] = [
    { href: "/", label: "Home", icon: Home01Icon, on: path === "/" },
    { href: signedIn ? "/account?tab=orders" : "/track-order", label: "My Order", icon: PackageMovingIcon, on: inOrders },
    { href: "/prescription", label: "Prescription", icon: PrescriptionIcon, on: path === "/prescription" },
    { href: "/wishlist", label: "Wishlist", icon: FavouriteIcon, on: path === "/wishlist" || (path === "/account" && tab === "wishlist") },
    { href: signedIn ? "/account" : "/login", label: signedIn ? "My Account" : "Log In", icon: UserCircleIcon, on: inAccount },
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
