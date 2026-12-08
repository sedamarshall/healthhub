import type { MetadataRoute } from "next";
import { STORE } from "@/lib/config";
import { indexingAllowed } from "@/lib/seo";

// Read at request time, so the switch follows .env without a rebuild.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  // Preview / test copies of the shop: ask every crawler to stay out.
  if (!indexingAllowed()) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/cart", "/checkout", "/order/", "/api/", "/pay/", "/wishlist", "/login", "/register", "/signin"] }],
    sitemap: `${STORE.appUrl}/sitemap.xml`,
  };
}
