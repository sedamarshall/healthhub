import type { NextConfig } from "next";

/**
 * Content-Security-Policy: where the browser may load scripts, frames, etc. from, and where forms may post.
 * - Scripts only from this site (+ Cloudflare Turnstile and Google Analytics). 'unsafe-inline' is needed for Next.js' inline
 *   page-data scripts and the dark-mode boot script; everything else (frames, plugins, <base>, other sites
 *   embedding us) is locked down.
 * - connect-src allows Google Analytics' collection endpoints. Google Ads scripts (remarketing linked to
 *   the client's Google tag) stay blocked on purpose.
 * - form-action allows iPay's hosted payment page.
 * - Dev mode needs 'unsafe-eval' for hot reload.
 */
// The checkout map (NEXT_PUBLIC_GOOGLE_MAPS_KEY) loads from Google. Without a key these addresses stay blocked.
const maps = (sources: string) => (process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY ? ` ${sources}` : "");

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://www.googletagmanager.com${maps("https://maps.googleapis.com")}${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`,
  `style-src 'self' 'unsafe-inline'${maps("https://fonts.googleapis.com")}`,
  "img-src 'self' data: blob: https:",
  `font-src 'self' data:${maps("https://fonts.gstatic.com")}`,
  `worker-src 'self'${maps("blob:")}`,
  `connect-src 'self' https://challenges.cloudflare.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://www.googletagmanager.com https://stats.g.doubleclick.net${maps("https://*.googleapis.com https://*.gstatic.com data: blob:")}`,
  "frame-src 'self' https://challenges.cloudflare.com",
  "frame-ancestors 'self'",
  "form-action 'self' https://payments.ipayafrica.com",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Lets a production test build live next to a running `next dev` without the two overwriting each
  // other's files (NEXT_DIST_DIR=.next-audit). Unset everywhere else, including the live server.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  images: {
    formats: ["image/webp"],
    minimumCacheTTL: 31536000,
    // Product photos never show wider than ~640px (1920 for the home slider). The defaults go up to 3840px,
    // which made every card list 10 sizes and let the server spend CPU making huge copies nobody needs.
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [32, 64, 96, 128, 256, 384],
  },
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(self)" }, // microphone: voice search; geolocation: delivery pin
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "Content-Security-Policy", value: csp },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
      { source: "/img/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
  async rewrites() {
    return [
      // Old OpenCart URLs (index.php?route=...) are answered by a 301 handler.
      { source: "/index.php", destination: "/api/legacy" },
      { source: "/image/:path*", destination: "/api/legacy-image/:path*" },
    ];
  },
};

export default nextConfig;
