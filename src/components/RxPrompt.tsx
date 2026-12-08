"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Call02Icon, FileUploadIcon, PrescriptionIcon, WhatsappIcon } from "@hugeicons/core-free-icons";
import { waLink } from "./Social";

/**
 * The "Prescription" button (desktop header and mobile bottom bar). Opens a small panel: upload a
 * prescription, call a pharmacist or WhatsApp. A bottom sheet on phones, a centred box on larger screens.
 */
export function RxPrompt({ phone, whatsapp, className, children }: { phone: string; whatsapp?: string; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const btn = "flex h-12 w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold transition-colors";

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className} aria-haspopup="dialog">
        {children}
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="rx-prompt-title">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-md rounded-t-3xl bg-white p-6 pb-8 shadow-2xl sm:rounded-3xl sm:pb-6">
            <span className="mx-auto mb-4 block h-1.5 w-12 rounded-full bg-line sm:hidden" />
            <h2 id="rx-prompt-title" className="flex items-center gap-2 font-heading text-xl font-bold text-ink">
              <HugeiconsIcon icon={PrescriptionIcon} size={22} className="text-brand-600" /> Prescription
            </h2>
            <p className="mt-2 text-[15px] text-muted">Upload a valid prescription for our pharmacist to review, or talk to a pharmacist for help.</p>
            <div className="mt-5 space-y-3">
              <Link href="/prescription" onClick={() => setOpen(false)} className={`${btn} bg-brand-600 text-white hover:bg-brand-700`}>
                <HugeiconsIcon icon={FileUploadIcon} size={20} /> Upload Prescription
              </Link>
              <a href={`tel:${phone.replace(/\s/g, "")}`} className={`${btn} border border-brand-600 text-brand-700 hover:bg-brand-50`}>
                <HugeiconsIcon icon={Call02Icon} size={20} /> Call a Pharmacist
              </a>
              {whatsapp && (
                <a href={waLink(whatsapp, "Hello, I'd like help with a prescription.")} target="_blank" rel="noopener" className={`${btn} border border-line text-ink hover:border-brand-600`}>
                  <HugeiconsIcon icon={WhatsappIcon} size={20} /> WhatsApp a Pharmacist
                </a>
              )}
              <button type="button" onClick={() => setOpen(false)} className="w-full py-2 text-[15px] font-semibold text-muted hover:text-ink">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
