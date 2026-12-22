import { NextResponse } from "next/server";
import { createLeadCaptcha } from "@/lib/lead-captcha";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(createLeadCaptcha(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Security question unavailable. Please try again." }, { status: 503 });
  }
}
