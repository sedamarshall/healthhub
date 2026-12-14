import { NextResponse, type NextRequest } from "next/server";
import { linkGuestOrders } from "@/lib/link-orders";
import { siteUrl } from "@/lib/config";

/** Target of the "Add them to my account" email link. */
export async function GET(req: NextRequest) {
  const n = await linkGuestOrders(req.nextUrl.searchParams.get("t") ?? "");
  const to = siteUrl(n === null ? "/account?linked=invalid" : `/account?tab=orders&linked=${n}`);
  return NextResponse.redirect(to);
}
