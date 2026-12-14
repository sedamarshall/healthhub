import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { Breadcrumbs } from "@/components/Listing";
import { RxUploadForm } from "@/components/RxUploadForm";
import { PhoneIcon } from "@/components/Icons";
import { waLink } from "@/components/Social";
import { HugeiconsIcon } from "@hugeicons/react";
import { WhatsappIcon } from "@hugeicons/core-free-icons";

export const metadata: Metadata = {
  title: "Upload Prescription",
  description: "Upload your doctor's prescription to Health Hub Chemist. Our pharmacist reviews it, calls you with a quote and delivers across Kenya.",
  alternates: { canonical: "/prescription" },
};

const STATUS: Record<string, { label: string; tone: string }> = {
  new: { label: "Waiting for pharmacist", tone: "bg-amber-100 text-amber-800" },
  contacted: { label: "Pharmacist contacted you", tone: "bg-brand-50 text-brand-700" },
  closed: { label: "Completed", tone: "bg-emerald-100 text-emerald-800" },
};

export default async function PrescriptionPage() {
  const [session, s] = await Promise.all([getSession(), getSettings()]);
  const [user, past] = session
    ? await Promise.all([
        prisma.user.findUnique({ where: { id: session.uid }, select: { phone: true } }),
        prisma.rxRequest.findMany({ where: { userId: session.uid }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, status: true, createdAt: true, originalName: true } }),
      ])
    : [null, []];
  const tel = s.phone.replace(/\s/g, "");
  const localPhone = user?.phone ? (user.phone.startsWith("254") ? `0${user.phone.slice(3)}` : user.phone) : undefined;

  return (
    <div className="container-x py-6">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Upload Prescription" }]} />
      <h1 className="section-title mb-2">Upload Prescription</h1>
      <p className="mb-8 max-w-2xl text-muted">Send us a photo of your prescription. Our pharmacist checks it, calls you with the price and delivery options, and we deliver to your door.</p>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        <div className="overflow-hidden rounded-2xl border border-line">
          <h2 className="bg-well px-6 py-4 font-heading text-xl font-bold">Your prescription</h2>
          <div className="p-6">
            {session ? (
              <RxUploadForm phone={localPhone} />
            ) : (
              <div className="space-y-4">
                <p className="text-[15px] text-ink">Please log in to upload your prescription, so our pharmacist can reach you and you can follow its progress.</p>
                <div className="flex flex-wrap gap-3">
                  <Link href="/login?next=/prescription" className="flex h-12 items-center rounded-full bg-brand-600 px-8 text-[15px] font-semibold text-white hover:bg-brand-700">Log In</Link>
                  <Link href="/register?next=/prescription" className="flex h-12 items-center rounded-full border border-line px-8 text-[15px] font-semibold text-ink hover:border-brand-600 hover:text-brand-600">Create Account</Link>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-line p-6">
            <p className="mb-3 font-heading text-lg font-bold">How it works</p>
            <ol className="space-y-2 text-[15px] text-muted">
              <li><span className="font-semibold text-ink">1.</span> Upload a clear photo or PDF of a valid prescription.</li>
              <li><span className="font-semibold text-ink">2.</span> Our pharmacist reviews it and calls you with a quote.</li>
              <li><span className="font-semibold text-ink">3.</span> Confirm, pay, and we deliver anywhere in Kenya.</li>
            </ol>
          </div>
          <div className="rounded-2xl border border-line p-6">
            <p className="mb-3 font-heading text-lg font-bold">Prefer to talk?</p>
            <div className="flex flex-wrap gap-3">
              <a href={`tel:${tel}`} className="flex h-11 items-center gap-2 rounded-full border border-line px-5 text-sm font-semibold text-ink hover:border-brand-600 hover:text-brand-600">
                <PhoneIcon className="h-4 w-4" /> Call a pharmacist
              </a>
              {s.whatsapp && (
                <a href={waLink(s.whatsapp, "Hello, I'd like help with a prescription.")} target="_blank" rel="noopener" className="flex h-11 items-center gap-2 rounded-full border border-line px-5 text-sm font-semibold text-ink hover:border-brand-600 hover:text-brand-600">
                  <HugeiconsIcon icon={WhatsappIcon} size={18} /> WhatsApp
                </a>
              )}
            </div>
          </div>
          {past.length > 0 && (
            <div className="rounded-2xl border border-line p-6">
              <p className="mb-3 font-heading text-lg font-bold">Your recent uploads</p>
              <ul className="space-y-3">
                {past.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate text-ink">{r.originalName}</span>
                      <span className="text-muted">{r.createdAt.toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}</span>
                    </span>
                    <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${(STATUS[r.status] ?? STATUS.new).tone}`}>{(STATUS[r.status] ?? STATUS.new).label}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
