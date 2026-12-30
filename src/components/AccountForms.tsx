"use client";

import type { AddressDetails } from "@/lib/address";
import { keepFields } from "@/lib/keep-form";

import { useActionState } from "react";
import { changePassword, saveAddress, updateProfile, type AccountState } from "@/app/actions/account";
import { AddressFields } from "./AddressFields";
import { Field } from "./Field";


function Msg({ s }: { s: AccountState }) {
  if (s.error) return <p className="text-sm text-sale" role="alert">{s.error}</p>;
  if (s.ok) return <p className="text-sm text-brand-600" role="status">{s.ok}</p>;
  return null;
}
const btn = "h-12 rounded-full bg-brand-600 px-8 text-[15px] font-semibold text-white shadow-[0_6px_15px_rgba(161,15,228,0.16)] hover:bg-brand-700 disabled:opacity-60";

export function ProfileForm({ name, email, phone }: { name: string; email: string; phone: string }) {
  const [s, action, pending] = useActionState<AccountState, FormData>(updateProfile, {});
  return (
    <form onSubmit={keepFields(action)} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Full name" name="name" required defaultValue={name} autoComplete="name" />
        <Field label="Phone number" name="phone" type="tel" required defaultValue={phone} autoComplete="tel" />
        <Field label="Email address" name="email" type="email" required defaultValue={email} autoComplete="email" className="sm:col-span-2" />
        <Field label="Current password (only to change your email)" name="currentPassword" type="password" autoComplete="current-password" className="sm:col-span-2" />
      </div>
      <Msg s={s} />
      <button disabled={pending} className={btn}>{pending ? "Saving…" : "Save Changes"}</button>
    </form>
  );
}

export function PasswordForm() {
  const [s, action, pending] = useActionState<AccountState, FormData>(changePassword, {});
  return (
    <form onSubmit={keepFields(action)} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Current password" name="current" type="password" required autoComplete="current-password" />
        <Field label="New password" name="next" type="password" required minLength={8} autoComplete="new-password" />
        <Field label="Confirm new password" name="confirm" type="password" required minLength={8} autoComplete="new-password" />
      </div>
      <Msg s={s} />
      <button disabled={pending} className={btn}>{pending ? "Saving…" : "Change Password"}</button>
    </form>
  );
}

export function AddressForm({ county, d }: { county: string | null; d: Partial<AddressDetails> }) {
  const [s, action, pending] = useActionState<AccountState, FormData>(saveAddress, {});
  return (
    <form onSubmit={keepFields(action)} className="space-y-4">
      <AddressFields county={county} d={d} />
      <Msg s={s} />
      <button disabled={pending} className={btn}>{pending ? "Saving…" : "Save Address"}</button>
    </form>
  );
}
