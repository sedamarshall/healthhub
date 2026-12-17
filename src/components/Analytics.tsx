import Script from "next/script";

/**
 * Google Analytics 4 on shop pages (not the admin). The ID comes from Admin → Settings → SEO and is only
 * used when it looks like a GA4 measurement ID, so nothing else can be injected into the page.
 * Page changes inside the shop are counted by GA4's "enhanced measurement" (browser history events).
 *
 * Robots are left out: automated browsers (navigator.webdriver, headless Chrome, crawlers, page-speed
 * tools) run the page like a visitor and would otherwise be counted, mostly from data centres abroad.
 */
const BOTS = "bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|preview|phantom|selenium|puppeteer|playwright";

export function Analytics({ id }: { id: string }) {
  if (!/^G-[A-Z0-9]{4,20}$/.test(id)) return null;
  return (
    <Script id="ga4" strategy="afterInteractive">
      {`(function(){var n=navigator;if(n.webdriver||/${BOTS}/i.test(n.userAgent))return;` +
        `window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config','${id}');` +
        `var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${id}';document.head.appendChild(s);})();`}
    </Script>
  );
}
