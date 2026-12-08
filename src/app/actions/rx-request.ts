"use server";

import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { sniffType } from "@/lib/uploads";
import { allow, clientIp } from "@/lib/ratelimit";
import { getSettings } from "@/lib/settings";
import { later } from "@/lib/notify";
import { sendMail } from "@/lib/mail";
import { normalizeKenyanPhone } from "@/lib/utils";

export type RxRequestState = { error?: string; ok?: boolean };

const RX_TYPES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const RX_MAX_BYTES = 8 * 1024 * 1024;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * "Upload prescription" page: a signed-in customer sends a prescription without building a cart.
 * It lands in Admin → Prescriptions → Upload requests, and the pharmacist calls back with a quote.
 */
export async function submitRxRequest(_p: RxRequestState, f: FormData): Promise<RxRequestState> {
  const s = await getSession();
  if (!s) return { error: "Please log in to upload your prescription." };

  const phone = normalizeKenyanPhone(String(f.get("phone") ?? ""));
  if (!phone) return { error: "Enter a valid Kenyan phone number so our pharmacist can call you." };
  const note = String(f.get("note") ?? "").trim().slice(0, 1000) || null;

  const file = f.get("prescription");
  if (!(file instanceof File) || file.size === 0) return { error: "Please choose a photo or PDF of your prescription." };
  if (file.size > RX_MAX_BYTES) return { error: "The file must be under 8 MB." };

  // Each upload stores a file and emails the store, so cap it per account and per connection.
  const ip = await clientIp();
  if (!(await allow(`rxreq:${s.uid}`, 5, 24 * 60 * 60_000)) || !(await allow(`rxreq:ip:${ip}`, 10, 60 * 60_000))) {
    return { error: "You've sent several prescriptions today. Please call us if you need more help." };
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const real = sniffType(buf); // the real file type from its bytes, not what the browser says
  if (!real || !RX_TYPES[real]) return { error: "The prescription must be a PDF, JPG, PNG or WEBP file." };

  const dir = join(process.cwd(), "storage", "prescriptions");
  await mkdir(dir, { recursive: true });
  const stored = `req-${Date.now()}-${randomBytes(8).toString("hex")}.${RX_TYPES[real]}`;
  await writeFile(join(dir, stored), buf);

  let id: number;
  try {
    const row = await prisma.rxRequest.create({
      data: { userId: s.uid, name: s.name, phone, note, filePath: stored, originalName: file.name.slice(0, 120), mimeType: real },
    });
    id = row.id;
  } catch {
    await unlink(join(dir, stored)).catch(() => {});
    return { error: "We couldn't save your prescription. Please try again or call us." };
  }

  const settings = await getSettings();
  later(() =>
    sendMail(
      settings.email,
      `New prescription upload #${id} from ${s.name}`,
      "New prescription to review",
      `<p><strong>${esc(s.name)}</strong> (${esc(s.email)}) uploaded a prescription.</p>
       <p>Phone: <strong>0${phone.slice(3)}</strong></p>
       ${note ? `<p>Note: ${esc(note)}</p>` : ""}
       <p>Open Admin → Prescriptions → Upload requests to view it and call the customer back.</p>`,
    ),
  );
  revalidatePath("/prescription");
  return { ok: true };
}
