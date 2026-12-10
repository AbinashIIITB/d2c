import type { Lead } from "./local-leads";

const TELEGRAM_API_BASE = "https://api.telegram.org";
const MAX_MESSAGE_LENGTH = 4000;

const istFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

function getTelegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() || "";
  const rawChats = process.env.TELEGRAM_CHAT_ID?.trim() || "";
  const chatIds = rawChats
    .split(/[\s,]+/)
    .map((id) => id.trim())
    .filter(Boolean);
  return { token, chatIds };
}

export function isTelegramConfigured(): boolean {
  const { token, chatIds } = getTelegramConfig();
  return Boolean(token && chatIds.length > 0);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function adminLeadsUrl(): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://direct2campus.com").replace(/\/+$/, "");
  return `${base}/admin/leads`;
}

function extractCleanNotes(lead: Lead): string {
  const msg = (lead.message || "").trim();
  if (!msg) return "";
  if (lead.course) {
    const prefix = `Course: ${lead.course}`;
    if (msg === prefix) return "";
    if (msg.startsWith(`${prefix} | `)) return msg.slice(prefix.length + 3).trim();
  }
  return msg;
}

export function formatTelegramLeadMessage(lead: Lead): string {
  const category = lead.category?.trim() || "General Enquiry";
  const lines: string[] = [
    `🎓 <b>New Lead — Direct2Campus</b>`,
    "",
    `<b>Name:</b> ${escapeHtml(lead.name)}`,
    `<b>Phone:</b> ${escapeHtml(lead.phone)}`,
  ];

  if (lead.email) lines.push(`<b>Email:</b> ${escapeHtml(lead.email)}`);
  lines.push(`<b>Category:</b> ${escapeHtml(category)}`);
  if (lead.formType || lead.leadType) {
    lines.push(`<b>Source:</b> ${escapeHtml(lead.formType || lead.leadType || "")}`);
  }
  if (lead.course) lines.push(`<b>Course:</b> ${escapeHtml(lead.course)}`);
  if (lead.interestedCollege || lead.college) {
    lines.push(`<b>College:</b> ${escapeHtml(lead.interestedCollege || lead.college || "")}`);
  }
  if (lead.exam) lines.push(`<b>Exam:</b> ${escapeHtml(lead.exam)}`);

  const details = extractCleanNotes(lead);
  if (details) lines.push(`<b>Details:</b> ${escapeHtml(details)}`);

  const timestamp = lead.submittedAt || lead.created_at;
  const formattedTime = timestamp && Number.isFinite(Date.parse(timestamp))
    ? istFormatter.format(new Date(timestamp))
    : istFormatter.format(new Date());

  lines.push(`<b>Time:</b> ${escapeHtml(formattedTime)} IST`);
  lines.push(`<b>ID:</b> <code>${escapeHtml(lead.id)}</code>`);
  lines.push("");
  lines.push(`<a href="${escapeHtml(adminLeadsUrl())}">Open Admin Leads →</a>`);

  const text = lines.join("\n");
  return text.length > MAX_MESSAGE_LENGTH
    ? `${text.slice(0, MAX_MESSAGE_LENGTH - 3)}...`
    : text;
}

async function sendTelegramMessage(token: string, chatId: string, text: string): Promise<void> {
  const response = await fetch(`${TELEGRAM_API_BASE}/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });

  const payload = (await response.json().catch(() => null)) as { ok?: boolean; description?: string } | null;
  if (!response.ok || payload?.ok !== true) {
    const detail = payload?.description || `HTTP ${response.status}`;
    throw new Error(`Telegram API rejected message (${detail}).`);
  }
}

export async function sendTelegramLeadNotification(lead: Lead): Promise<void> {
  const { token, chatIds } = getTelegramConfig();
  if (!token || chatIds.length === 0) return;

  const text = formatTelegramLeadMessage(lead);
  const results = await Promise.allSettled(
    chatIds.map((chatId) => sendTelegramMessage(token, chatId, text)),
  );
  const failed = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
  if (failed.length === results.length && failed[0]) {
    throw failed[0].reason instanceof Error ? failed[0].reason : new Error("Telegram notification failed.");
  }
}

export async function sendTelegramTestMessage(): Promise<void> {
  const { token, chatIds } = getTelegramConfig();
  if (!token || chatIds.length === 0) {
    throw new Error("Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in server environment variables first.");
  }

  const text = [
    "✅ <b>Direct2Campus Telegram Alerts Connected</b>",
    "",
    "New student enquiries submitted on the website will appear here automatically.",
    "",
    `<a href="${escapeHtml(adminLeadsUrl())}">Open Admin Leads →</a>`,
  ].join("\n");

  for (const chatId of chatIds) {
    await sendTelegramMessage(token, chatId, text);
  }
}
