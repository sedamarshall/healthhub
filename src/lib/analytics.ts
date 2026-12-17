/**
 * Google Analytics 4 events sent from the browser. They do nothing where Analytics isn't loaded
 * (admin, test copies, local), so callers never need to check.
 * Google Ads imports "purchase" from Analytics as its sales conversion.
 */

export type AnalyticsItem = { item_id: string; item_name: string; price: number; quantity: number; item_brand?: string };

type Gtag = (command: "event", name: string, params: Record<string, unknown>) => void;
declare global { interface Window { gtag?: Gtag } }

/** Sends now if Analytics is ready, otherwise waits up to 10 s for it to load. Resolves true once sent. */
export function sendEvent(name: string, params: Record<string, unknown>): Promise<boolean> {
  return new Promise((resolve) => {
    let tries = 0;
    const attempt = () => {
      if (typeof window === "undefined") return resolve(false);
      if (window.gtag) {
        window.gtag("event", name, params);
        return resolve(true);
      }
      if (++tries > 20) return resolve(false);
      setTimeout(attempt, 500);
    };
    attempt();
  });
}

export function trackAddToCart(item: AnalyticsItem) {
  void sendEvent("add_to_cart", { currency: "KES", value: item.price * item.quantity, items: [item] });
}
