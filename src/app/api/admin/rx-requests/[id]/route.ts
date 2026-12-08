import { readFile } from "node:fs/promises";
import { join, basename } from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

/** Uploaded prescriptions are private: only pharmacists/admins can open them. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  if (!s || (s.role !== "admin" && s.role !== "pharmacist")) return new NextResponse("Forbidden", { status: 403 });
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new NextResponse("Not found", { status: 404 });
  const rx = await prisma.rxRequest.findUnique({ where: { id } });
  if (!rx) return new NextResponse("Not found", { status: 404 });
  try {
    const data = await readFile(join(process.cwd(), "storage", "prescriptions", basename(rx.filePath)));
    return new NextResponse(new Uint8Array(data), {
      headers: { "Content-Type": rx.mimeType, "Content-Disposition": `inline; filename="prescription-request-${rx.id}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new NextResponse("File missing", { status: 404 });
  }
}
