import { parseDetails, PROPERTY_TYPES } from "@/lib/address";

/** Extra delivery information under an order's address line: property type, second phone, instructions and map link. */
export function DeliveryDetails({ json, linkClass }: { json: string | null; linkClass: string }) {
  const d = parseDetails(json);
  if (!d) return null;
  return (
    <>
      {PROPERTY_TYPES[d.propertyType] && <p>{PROPERTY_TYPES[d.propertyType].label}</p>}
      {d.altPhone && <p>Alternative phone: <a href={`tel:+${d.altPhone}`} className={linkClass}>0{d.altPhone.slice(3)}</a></p>}
      {d.instructions && <p>Instructions: {d.instructions}</p>}
      {d.mapUrl && <p><a href={d.mapUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>Open location in Google Maps</a></p>}
    </>
  );
}
