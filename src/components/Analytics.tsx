import Script from "next/script";

/**
 * Google Analytics 4 on shop pages (not the admin). The ID comes from Admin → Settings → SEO and is only
 * used when it looks like a GA4 measurement ID, so nothing else can be injected into the page.
 * Page changes inside the shop are counted by GA4's "enhanced measurement" (browser history events).
 */
export function Analytics({ id }: { id: string }) {
  if (!/^G-[A-Z0-9]{4,20}$/.test(id)) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="ga4" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${id}');`}
      </Script>
    </>
  );
}
