/**
 * Runs once when the server starts. The store works in Nairobi time: sale and coupon start/end times typed
 * in the admin, order dates, order numbers and monthly reports. VPS servers usually run on UTC, which would
 * shift all of these by 3 hours, so the app sets its own timezone instead of relying on the server's.
 */
export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") process.env.TZ = process.env.STORE_TZ || "Africa/Nairobi";
}
