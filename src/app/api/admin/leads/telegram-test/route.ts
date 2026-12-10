import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/auth";
import { checkLeadsUnlocked } from "@/lib/leads-lock";
import { isTelegramConfigured, sendTelegramTestMessage } from "@/lib/telegram";

export async function POST() {
  const user = await getAdminUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Only owners can test Telegram alerts." }, { status: 403 });
  }
  if (!user.id && !(await checkLeadsUnlocked())) {
    return NextResponse.json({ error: "LEADS_LOCKED" }, { status: 403 });
  }
  if (!isTelegramConfigured()) {
    return NextResponse.json(
      { error: "Add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in server environment variables and redeploy." },
      { status: 400 },
    );
  }

  try {
    await sendTelegramTestMessage();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not send Telegram test message." },
      { status: 502 },
    );
  }
}
