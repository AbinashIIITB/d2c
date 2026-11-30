import { NextResponse } from "next/server";
import { adminCookieOptions, createSession } from "@/lib/auth";
import { isRateLimited, recordFailedAttempt } from "@/lib/leads-lock";
import { acceptInvite, TeamError } from "@/lib/team-store";

export async function POST(req: Request) {
  const key = "team-invite:" + (req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown");
  if (isRateLimited(key)) return NextResponse.json({ error: "Too many attempts. Try again in 10 minutes." }, { status: 429 });
  const body = await req.json().catch(() => null);
  try {
    const member = await acceptInvite(body?.token, body?.password);
    const response = NextResponse.json({ role: member.role });
    response.cookies.set("admin_token", await createSession(member.role, member), adminCookieOptions);
    return response;
  } catch (error) {
    if (error instanceof TeamError) {
      if (error.status === 404) recordFailedAttempt(key);
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Could not accept the invite." }, { status: 500 });
  }
}
