import type { MetadataRoute } from "next";
import { STORE } from "@/lib/config";
import { indexingAllowed } from "@/lib/seo";

// Read at request time, so the switch follows .env without a rebuild.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  // Preview / test copies of the shop: ask every crawler to stay out.
  if (!indexingAllowed()) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/cart", "/checkout", "/order/", "/api/", "/pay/", "/wishlist", "/login", "/register", "/signin"] },
      // Low-value crawlers kept out to save server load: AI-training collectors and minor SEO bots.
      // Search engines (Googlebot, Bingbot), ChatGPT search (OAI-SearchBot, ChatGPT-User), Perplexity and
      // Facebook/Instagram link previews (facebookexternalhit, meta-webindexer) stay allowed.
      { userAgent: ["GPTBot", "Amazonbot", "meta-externalagent", "MJ12bot", "PetalBot", "CCBot", "Bytespider", "ClaudeBot"], disallow: "/" },
    ],
    sitemap: `${STORE.appUrl}/sitemap.xml`,
  };
}
