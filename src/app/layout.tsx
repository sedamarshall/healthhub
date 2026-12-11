import type { Metadata, Viewport } from "next";
import { Mona_Sans } from "next/font/google";
import { STORE } from "@/lib/config";
import { getSettings } from "@/lib/settings";
import { indexingAllowed } from "@/lib/seo";
import "./globals.css";
import "./theme-dark.css";
import { themeBootScript } from "@/components/ThemeToggle";

// Mona Sans (GitHub, SIL Open Font License) is the single typeface for the whole system (shop + admin).
// Variable font: one file covers every weight (listing weights downloaded several separate files).
const mainFont = Mona_Sans({ subsets: ["latin"], variable: "--font-main", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    metadataBase: new URL(STORE.appUrl),
    title: { default: s.seoTitle, template: `%s | ${s.storeName}` },
    description: s.seoDescription,
    applicationName: s.storeName,
    // Link previews when a page is shared. Pages with their own picture (products) replace the image.
    openGraph: { type: "website", siteName: s.storeName, locale: "en_KE", title: s.seoTitle, description: s.seoDescription, url: "/", images: [{ url: "/brand/og.png", width: 1200, height: 630, alt: s.storeName }] },
    twitter: { card: "summary_large_image", title: s.seoTitle, description: s.seoDescription, images: ["/brand/og.png"] },
    // Preview / test addresses are kept out of search engines (see indexingAllowed).
    ...(indexingAllowed() ? {} : { robots: { index: false, follow: false } }),
    icons: { icon: [{ url: "/brand/icon.svg", type: "image/svg+xml" }, { url: "/brand/favicon.png", sizes: "64x64", type: "image/png" }], apple: "/brand/apple-icon.png" },
    ...(s.googleVerification ? { verification: { google: s.googleVerification } } : {}),
  };
}

export const viewport: Viewport = { themeColor: "#a10fe4", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-KE" className={mainFont.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
