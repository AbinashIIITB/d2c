import { NextResponse } from "next/server";
import { adminCookieOptions, createSession, loginAdmin } from "@/lib/auth";
import { clearAttempts, isRateLimited, recordFailedAttempt } from "@/lib/leads-lock";

export async function POST(req: Request) {
  const key = "admin-login:" + (req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown");
  if (isRateLimited(key)) {
    return NextResponse.json({ message: "Too many login attempts. Try again in 10 minutes." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  if (typeof body?.username !== "string" || typeof body?.password !== "string" ||
      body.username.length > 254 || body.password.length > 200) {
    return NextResponse.json({ message: "Invalid credentials." }, { status: 400 });
  }

  try {
    const account = await loginAdmin(body.username.trim(), body.password);
    if (!account) {
      recordFailedAttempt(key);
      return NextResponse.json({ message: "Invalid credentials." }, { status: 401 });
    }

    const response = NextResponse.json({ success: true, role: account.role });
    response.cookies.set("admin_token", await createSession(account.role, account.member), adminCookieOptions);
    clearAttempts(key);
    return response;
  } catch {
    return NextResponse.json({ message: "Login is unavailable. Check the server configuration." }, { status: 503 });
  }
}
