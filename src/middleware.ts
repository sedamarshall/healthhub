import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import { siteUrl } from "@/lib/config";

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);

  if (pathname.startsWith("/admin")) {
    if (!session || (session.role !== "admin" && session.role !== "pharmacist")) {
      const url = siteUrl("/signin");
      url.searchParams.set("next", pathname + search);
      return NextResponse.redirect(url);
    }
  }
  if (pathname.startsWith("/account") && !session) {
    const url = siteUrl("/login");
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*", "/account/:path*"] };
