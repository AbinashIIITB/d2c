import { ADMISSION_CONVERSION_DESTINATION } from "./google-ads";

const trackedLeadIds = new Set<string>();

export async function submitLead(fields: Record<string, unknown>) {
  const response = await fetch("/api/leads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, sourcePath: window.location.pathname }),
  });
  const receipt = await response.json().catch(() => null);
  if (!response.ok || receipt?.success !== true || typeof receipt.leadId !== "string" || !receipt.leadId.trim()) {
    throw new Error(typeof receipt?.message === "string" ? receipt.message : "Could not submit your enquiry. Please try again.");
  }

  const leadId = receipt.leadId.trim();
  const isLiveSite = ["direct2campus.com", "www.direct2campus.com"].includes(window.location.hostname);
  if (isLiveSite && !trackedLeadIds.has(leadId)) {
    trackedLeadIds.add(leadId);
    // Tracking failures must never turn a saved enquiry into a failed submission.
    try {
      window.gtag?.("event", "conversion", {
        send_to: ADMISSION_CONVERSION_DESTINATION,
        transaction_id: leadId,
        value: 1,
        currency: "INR",
      });
    } catch (error) {
      console.warn("Unable to record the lead conversion event.", error);
    }
  }
}
