"use client";

import { useActionState } from "react";
import { keepFields } from "@/lib/keep-form";
import { submitRxRequest, type RxRequestState } from "@/app/actions/rx-request";
import { Field, FieldArea } from "./Field";

/** Upload a prescription without an order; the pharmacist calls back with a quote. */
export function RxUploadForm({ phone }: { phone?: string }) {
  const [s, action, pending] = useActionState<RxRequestState, FormData>(submitRxRequest, {});
  if (s.ok) {
    return (
      <div className="rounded-2xl bg-brand-50 p-5 text-[15px] text-brand-700" role="status">
        <p className="font-semibold">Thank you, we&apos;ve received your prescription.</p>
        <p className="mt-1">Our pharmacist will review it and call you shortly with the price and delivery options.</p>
      </div>
    );
  }
  return (
    <form onSubmit={keepFields(action)} className="space-y-4">
      <div>
        <label htmlFor="rx-file" className="mb-2 block text-[15px] font-semibold text-ink">Prescription (photo or PDF) *</label>
        <input
          id="rx-file"
          type="file"
          name="prescription"
          required
          accept="application/pdf,image/jpeg,image/png,image/webp"
          className="w-full rounded-full border border-dashed border-brand-600 px-4 py-3 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:text-brand-700"
        />
        <p className="mt-1.5 text-xs text-muted">Make sure the doctor&apos;s name, the date and the medicines are clear. Max 8 MB.</p>
      </div>
      <Field label="Phone number *" name="phone" type="tel" inputMode="tel" required defaultValue={phone} />
      <div>
        <FieldArea label="Anything we should know?" name="note" rows={3} maxLength={1000} />
        <p className="mt-1.5 text-xs text-muted">For example: quantity needed, your delivery area, or a medicine you already have.</p>
      </div>
      {s.error && <p className="text-sm text-sale" role="alert">{s.error}</p>}
      <button disabled={pending} className="h-12 w-full rounded-full bg-brand-600 px-8 text-[15px] font-semibold text-white shadow-[0_6px_15px_rgba(161,15,228,0.16)] hover:bg-brand-700 disabled:opacity-60 sm:w-auto">
        {pending ? "Uploading…" : "Send Prescription"}
      </button>
    </form>
  );
}
