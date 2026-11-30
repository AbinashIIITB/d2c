import { NextResponse, type NextRequest } from "next/server";
import { resolveAdminSession } from "./lib/auth";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login" || pathname === "/admin/invite") return NextResponse.next();

  const session = await resolveAdminSession(request.cookies.get("admin_token")?.value);
  if (!session) return NextResponse.redirect(new URL("/admin/login", request.url));
  const leadsPage = pathname === "/admin/leads" || pathname.startsWith("/admin/leads/");
  if (session.role === "LEADS" && !leadsPage) {
    return NextResponse.redirect(new URL("/admin/leads", request.url));
  }
  if (session.role !== "SUPER_ADMIN" && (pathname === "/admin/team" || pathname.startsWith("/admin/team/"))) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*"] };
