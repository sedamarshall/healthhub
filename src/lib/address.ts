import { normalizeKenyanPhone } from "./utils";

/** Structured delivery address, stored as JSON on orders and customers (`addressDetails`). Safe to import in the browser. */
export type AddressDetails = {
  area: string; street: string; landmark: string; propertyType: string; building: string; block: string;
  floor: string; unit: string; instructions: string; altPhone: string; mapUrl: string;
};

/** What each property type is asked for. `building` / `unit` labels ending in " *" are required; a missing one isn't asked. */
export const PROPERTY_TYPES: Record<string, { label: string; building?: string; unit?: string; floors?: boolean }> = {
  apartment: { label: "Apartment", building: "Building / court name *", unit: "House / unit number", floors: true },
  house: { label: "House", building: "Estate / court name", unit: "House number or gate description *" },
  office: { label: "Office / business", building: "Building / company name *", unit: "Office number", floors: true },
  other: { label: "Other", building: "Name of the place *" },
};

const MAX: Record<keyof AddressDetails, number> = {
  area: 100, street: 150, landmark: 120, propertyType: 20, building: 120, block: 60, floor: 30, unit: 80, instructions: 300, altPhone: 20, mapUrl: 500,
};
const KEYS = Object.keys(MAX) as (keyof AddressDetails)[];

/**
 * Turns what a shopper gives us (GPS coordinates, a Google Maps link, or a Plus Code) into a safe Google Maps link.
 * Only Google's own map addresses are accepted, because staff and riders will click it. Returns null if it isn't one.
 */
export function mapLink(text: string): string | null {
  const t = text.trim().slice(0, 1000);
  const url = t.match(/https?:\/\/[^\s<>"']+/i)?.[0]; // sharing from the Maps app often adds the place name before the link
  if (url) {
    try {
      const u = new URL(url);
      const google = /^(www\.|maps\.)?google\.(com|co\.ke)$/.test(u.hostname);
      const ok = !u.username && !u.port && (u.hostname === "maps.app.goo.gl" || (u.hostname === "goo.gl" && u.pathname.startsWith("/maps")) || (google && (u.hostname.startsWith("maps.") || u.pathname.startsWith("/maps"))));
      u.protocol = "https:";
      return ok && u.href.length <= MAX.mapUrl ? u.href : null;
    } catch { return null; }
  }
  const c = t.match(/^\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?$/);
  if (c) return Math.abs(+c[1]) <= 90 && Math.abs(+c[2]) <= 180 ? `https://www.google.com/maps/search/?api=1&query=${c[1]},${c[2]}` : null;
  if (/^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}(?=$|[\s,])/i.test(t) && t.length <= 120) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t)}`;
  return null;
}

/** Checks the address part of a submitted form. `mapPin` is the raw text the shopper pasted or the page filled in. */
export function readAddress(input: Record<string, unknown>): { details: AddressDetails; error?: undefined } | { error: string; details?: undefined } {
  const d = Object.fromEntries(KEYS.map((k) => [k, String(input[k] ?? "").trim().replace(/\s+/g, " ").slice(0, MAX[k])])) as AddressDetails;
  const type = Object.hasOwn(PROPERTY_TYPES, d.propertyType) ? PROPERTY_TYPES[d.propertyType] : null;
  if (!d.area) return { error: "Enter your area, estate or neighbourhood" };
  if (!d.street) return { error: "Enter your road or street name" };
  if (!type) return { error: "Choose your property type" };
  if (type.building?.endsWith("*") && !d.building) return { error: `Enter the ${type.building.replace(" *", "").toLowerCase()}` };
  if (type.unit?.endsWith("*") && !d.unit) return { error: `Enter the ${type.unit.replace(" *", "").toLowerCase()}` };
  if (!type.unit) d.unit = "";
  if (!type.floors) d.block = d.floor = "";
  if (d.altPhone) {
    const p = normalizeKenyanPhone(d.altPhone);
    if (!p) return { error: "Check the alternative phone number, e.g. 0712 345 678" };
    d.altPhone = p;
  }
  const pin = String(input.mapPin ?? "").trim();
  const link = pin ? mapLink(pin) : "";
  if (link === null) return { error: "We couldn't read that map location. Paste a Google Maps link or a Plus Code, or leave it empty." };
  d.mapUrl = link;
  return { details: d };
}

/** One line, smallest part first: "Unit 4B, Floor 3, Block C, Acacia Court, Mpaka Road, near Sarit Centre, Westlands". */
export function addressLine(d: Partial<AddressDetails>): string {
  const pre = (word: string, v?: string) => (v ? (/^[\dA-Z]{1,5}$/i.test(v) ? `${word} ${v}` : v) : "");
  const floor = d.floor && (/^\d+$/.test(d.floor) ? `Floor ${d.floor}` : /floor|ground|basement/i.test(d.floor) ? d.floor : `Floor ${d.floor}`);
  return [
    pre(d.propertyType === "house" ? "House" : d.propertyType === "office" ? "Office" : "Unit", d.unit), floor, pre("Block", d.block),
    d.building, d.street, d.landmark && (/^(near|next to|opposite|behind|opp\b)/i.test(d.landmark) ? d.landmark : `near ${d.landmark}`), d.area,
  ].filter(Boolean).join(", ");
}

/** Reads the stored JSON. Orders and customers from before this form have none. */
export function parseDetails(json: string | null | undefined): AddressDetails | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json);
    return v && typeof v === "object" ? (Object.fromEntries(KEYS.map((k) => [k, typeof v[k] === "string" ? v[k] : ""])) as AddressDetails) : null;
  } catch { return null; }
}

/** A customer's saved address, ready to prefill the form. Older one-line addresses go in the road field. */
export function savedAddress(u: { addressDetails?: string | null; street?: string | null; apartment?: string | null; area?: string | null; town?: string | null } | null): Partial<AddressDetails> {
  if (!u) return {};
  return parseDetails(u.addressDetails) ?? { street: [u.street, u.apartment, u.area, u.town].filter(Boolean).join(", ").slice(0, MAX.street) };
}
