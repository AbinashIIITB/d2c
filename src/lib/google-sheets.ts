export interface SheetLead {
  id: string;
  name: string;
  phone: string;
  email?: string;
  interestedCollege?: string;
  leadType?: string;
  message?: string;
  status?: string;
  notes?: string;
  submittedAt?: string;
}

type SheetAction =
  | { action: "list" }
  | ({ action: "create" } & SheetLead)
  | { action: "update"; id: string; status?: string; notes?: string }
  | { action: "delete"; id: string };

export function isGoogleSheetsConfigured() {
  return Boolean(process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim());
}

export async function callGoogleSheets(request: SheetAction) {
  const url = process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim();
  const secret = process.env.GOOGLE_SHEETS_WEBHOOK_SECRET?.trim();
  if (!url || !secret) throw new Error("Google Sheets webhook URL and secret are required.");

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ ...request, secret }),
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) throw new Error("Google Sheets webhook returned an HTTP error.");
  const result: { success?: boolean; found?: boolean; leads?: SheetLead[] } = await response.json();
  if (result.success !== true) throw new Error("Google Sheets webhook rejected the request.");
  return result;
}

export async function fetchFromAppsScript(): Promise<SheetLead[]> {
  const result = await callGoogleSheets({ action: "list" });
  if (!Array.isArray(result.leads)) throw new Error("Google Sheets webhook did not return a lead list.");
  return result.leads;
}
