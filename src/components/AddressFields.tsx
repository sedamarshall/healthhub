"use client";

import { useState } from "react";
import { COUNTIES } from "@/lib/counties";
import { PROPERTY_TYPES, type AddressDetails } from "@/lib/address";
import { Field, FieldArea, FieldSelect } from "./Field";
import { LocationPin } from "./LocationPin";

const head = "mb-3 text-base font-semibold text-ink";

/** The guided delivery address, shared by checkout and the account page. Only asks what the chosen property type needs. */
export function AddressFields({ county, d, mapPin }: { county?: string | null; d: Partial<AddressDetails>; mapPin?: string }) {
  const [type, setType] = useState(d.propertyType ?? "");
  const t = PROPERTY_TYPES[type];
  const altPhone = d.altPhone?.startsWith("254") ? `0${d.altPhone.slice(3)}` : d.altPhone;
  return (
    <div className="space-y-6">
      <div>
        <h6 className={head}>Where should we deliver?</h6>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FieldSelect label="County *" name="county" required defaultValue={county || "Nairobi"}>
            {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </FieldSelect>
          <Field label="Area / estate / neighbourhood *" name="area" required maxLength={100} autoComplete="address-level2" defaultValue={d.area} />
          <Field label="Road / street name *" name="street" required maxLength={150} autoComplete="address-line1" defaultValue={d.street} />
          <Field label="Nearest landmark" name="landmark" maxLength={120} defaultValue={d.landmark} />
        </div>
      </div>

      <fieldset>
        <legend className={head}>Property type *</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Object.entries(PROPERTY_TYPES).map(([k, p]) => (
            <label key={k} className="relative flex min-h-12 cursor-pointer items-center justify-center rounded-full border border-line px-3 text-center text-[15px] font-medium text-ink transition-colors has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-600 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-600/40">
              <input type="radio" name="propertyType" value={k} required checked={type === k} onChange={() => setType(k)} className="absolute inset-0 cursor-pointer opacity-0" />
              {p.label}
            </label>
          ))}
        </div>
        {t && (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {t.building && <Field label={t.building} name="building" required={t.building.endsWith("*")} maxLength={120} defaultValue={d.building} />}
            {t.unit && <Field label={t.unit} name="unit" required={t.unit.endsWith("*")} maxLength={80} defaultValue={d.unit} />}
            {t.floors && <Field label="Floor" name="floor" maxLength={30} defaultValue={d.floor} />}
            {t.floors && <Field label="Block / tower / phase" name="block" maxLength={60} defaultValue={d.block} />}
          </div>
        )}
      </fieldset>

      <div>
        <h6 className={head}>Help our rider find you <span className="font-normal text-muted">(optional)</span></h6>
        <LocationPin initial={mapPin ?? d.mapUrl ?? ""} />
        <div className="mt-4 grid grid-cols-1 gap-4">
          <Field label="Alternative phone number" name="altPhone" type="tel" inputMode="tel" pattern="^\+?[0-9 ]{9,15}$" title="e.g. 0712 345 678" defaultValue={altPhone} />
          <FieldArea label="Delivery instructions, e.g. use Gate B, call on arrival" name="instructions" rows={2} maxLength={300} defaultValue={d.instructions} />
        </div>
      </div>
    </div>
  );
}
