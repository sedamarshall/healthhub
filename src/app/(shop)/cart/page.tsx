import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getCart, getCartCoupon } from "@/lib/cart";
import { evaluateCoupon } from "@/lib/coupons";
import { canPurchase, kes, maxQty, saleActive } from "@/lib/utils";
import { Breadcrumbs } from "@/components/Listing";
import { Stars } from "@/components/ProductCard";
import { WishlistButton } from "@/components/Wishlist";
import { CartQty, CouponForm, ProceedToCheckout, RemoveAll, RemoveItem } from "@/components/CartLine";

export const metadata: Metadata = { title: "Shopping Cart", robots: { index: false } };

export default async function CartPage() {
  const [cart, code] = await Promise.all([getCart(), getCartCoupon()]);
  const coupon = code && cart.items.length ? await evaluateCoupon(code, cart.subtotal) : null;
  const discount = coupon?.ok ? coupon.discount : 0;
  const unavailable = cart.items.filter((i) => !canPurchase(i.product) || (i.product.stockStatus === "in_stock" && i.qty > i.product.stockQty));

  if (!cart.items.length) {
    return (
      <div className="container-x py-6">
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Cart" }]} />
        <div className="rounded-2xl border border-line px-6 py-16 text-center">
          <h1 className="font-heading text-2xl font-bold">Your cart is empty</h1>
          <p className="mt-2 text-muted">Browse our catalogue and add something you need.</p>
          <Link href="/search" className="btn-primary mt-6 h-12 px-8">Start shopping</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-x py-6">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Cart" }]} />
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-x-2">
          <h1 className="font-heading text-xl font-bold leading-[30px] text-ink">Cart</h1>
          <p className="text-base text-muted">({cart.count} item{cart.count === 1 ? "" : "s"})</p>
        </div>
        <RemoveAll />
      </div>
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 xl:col-span-8">

          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-line md:block">
            <table className="w-full min-w-[760px] text-left text-base">
              <thead className="bg-well">
                <tr className="h-11">
                  <th className="pl-4 font-semibold text-ink">Product</th>
                  <th className="px-4 font-semibold text-ink">Price</th>
                  <th className="px-4 font-semibold text-ink">Quantity</th>
                  <th className="px-4 font-semibold text-ink">Total Price</th>
                  <th className="px-4 font-semibold text-ink">Action</th>
                </tr>
              </thead>
              <tbody>
                {cart.items.map((i) => (
                  <tr key={i.id} className="border-b border-line last:border-0">
                    <td className="p-4">
                      <div className="flex items-center gap-x-4">
                        <Link href={`/p/${i.product.slug}`} className="relative size-[120px] shrink-0 overflow-hidden rounded-2xl bg-[#f4f3f5]">
                          {i.product.images[0] && <Image src={i.product.images[0].url} alt={i.product.name} fill sizes="120px" className="object-contain p-3 mix-blend-multiply" />}
                        </Link>
                        <div className="flex min-w-0 max-w-[260px] flex-col gap-y-1">
                          <Link href={`/p/${i.product.slug}`} className="line-clamp-2 font-semibold text-ink hover:text-brand-600" title={i.product.name}>{i.product.name}</Link>
                          {i.product.rxClass === "pom" && <p className="text-sm text-muted">Prescription required</p>}
                          <p className="text-sm text-muted">{i.product.stockStatus === "special_order" ? "Ships in 2–3 days" : `Available: ${i.product.stockQty}`}</p>
                          <div className="flex items-center gap-1 text-sm text-muted"><Stars value={i.product.ratingAvg} /> ({i.product.ratingCount})</div>
                          {!canPurchase(i.product) && <p className="text-sm font-semibold text-sale">No longer available, please remove</p>}
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap p-4">
                      <p className="font-semibold text-ink">{kes(i.unitPrice)}</p>
                      {saleActive(i.product) && <p className="text-faint line-through">{kes(i.product.price)}</p>}
                    </td>
                    <td className="p-4"><CartQty itemId={i.id} qty={i.qty} max={maxQty(i.product)} /></td>
                    <td className="whitespace-nowrap p-4 font-semibold text-ink">{kes(i.lineTotal)}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-x-3">
                        <WishlistButton item={{ id: i.product.id, slug: i.product.slug, name: i.product.name, price: kes(i.unitPrice), image: i.product.images[0]?.url }} className="!h-auto !w-auto !border-0" />
                        <RemoveItem itemId={i.id} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phones: one compact card per item (photo, name, price, quantity, remove). */}
          <div className="space-y-3 md:hidden">
            {cart.items.map((i) => (
              <div key={i.id} className="flex gap-3 rounded-2xl border border-line bg-white p-3">
                <Link href={`/p/${i.product.slug}`} className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-[#f4f3f5] min-[360px]:size-24">
                  {i.product.images[0] && <Image src={i.product.images[0].url} alt={i.product.name} fill sizes="96px" className="object-contain p-2 mix-blend-multiply" />}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start gap-2">
                    <Link href={`/p/${i.product.slug}`} className="line-clamp-2 min-w-0 flex-1 text-[15px] font-semibold leading-snug text-ink">{i.product.name}</Link>
                    <span className="-mr-1 -mt-0.5 flex shrink-0 items-center gap-2">
                      <WishlistButton item={{ id: i.product.id, slug: i.product.slug, name: i.product.name, price: kes(i.unitPrice), image: i.product.images[0]?.url }} className="!h-auto !w-auto !border-0" />
                      <RemoveItem itemId={i.id} />
                    </span>
                  </div>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {i.product.rxClass === "pom" ? "Prescription required · " : ""}
                    {i.product.stockStatus === "special_order" ? "Ships in 2–3 days" : "In stock"}
                  </p>
                  {!canPurchase(i.product) && <p className="text-[13px] font-semibold text-sale">No longer available, please remove</p>}
                  <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">
                    <div className="leading-tight">
                      <p className="font-bold text-ink">{kes(i.lineTotal)}</p>
                      {i.qty > 1 ? <p className="text-xs text-muted">{kes(i.unitPrice)} each</p> : saleActive(i.product) && <p className="text-xs text-faint line-through">{kes(i.product.price)}</p>}
                    </div>
                    <CartQty itemId={i.id} qty={i.qty} max={maxQty(i.product)} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <aside className="col-span-12 h-fit xl:col-span-4 xl:sticky xl:top-5">
          <div className="flex flex-col gap-y-5 md:gap-y-6 md:rounded-2xl md:border md:border-line md:p-6">
            <div className="flex flex-col gap-y-6 rounded-2xl border border-line p-4 md:p-6">
              <h5 className="font-heading text-xl font-bold leading-[30px] text-ink">Order Summary</h5>
              <div>
                <CouponForm applied={coupon?.ok ? coupon.code : code} />
                {coupon && !coupon.ok && <p className="mt-2 text-sm text-sale">{coupon.message}</p>}
              </div>
              <div>
                <div className="flex flex-col gap-y-6 border-b border-line pb-4 text-base">
                  <div className="flex justify-between"><span className="text-muted">Sub-Total</span><span className="font-semibold text-ink">{kes(cart.subtotal)}</span></div>
                  {discount > 0 && <div className="flex justify-between"><span className="text-muted">Discount ({coupon?.ok && coupon.code})</span><span className="font-semibold text-sale">−{kes(discount)}</span></div>}
                  <div className="flex justify-between"><span className="text-muted">Delivery</span><span className="text-muted">Calculated at checkout</span></div>
                </div>
                <div className="flex justify-between pt-4">
                  <h6 className="text-lg font-bold text-ink">Total</h6>
                  <h6 className="text-lg font-bold text-ink">{kes(cart.subtotal - discount)}</h6>
                </div>
              </div>
            </div>

            {cart.hasRx && <p className="rounded-xl bg-accent-soft p-3 text-sm">Your cart has prescription-only medicine. You&apos;ll upload your prescription at checkout and pay once our pharmacist approves it.</p>}
            {unavailable.length > 0 && <p className="text-sm text-sale">Some items are unavailable or more than we have in stock. Update them to continue.</p>}
            <ProceedToCheckout disabled={unavailable.length > 0} />
          </div>
        </aside>
      </div>
    </div>
  );
}
