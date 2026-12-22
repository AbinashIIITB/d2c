import { ADMISSION_CONVERSION_DESTINATION } from "./google-ads";

const trackedLeadIds = new Set<string>();

export const LEAD_CAPTCHA_REFRESH_EVENT = "d2c:lead-captcha-refresh";

export async function submitLead(fields: Record<string, unknown>, form: HTMLFormElement) {
  const data = new FormData(form);
  const captchaToken = data.get("captchaToken");
  const captchaAnswer = data.get("captchaAnswer");
  const refreshCaptcha = (message = "") => form.dispatchEvent(new CustomEvent(LEAD_CAPTCHA_REFRESH_EVENT, { detail: message }));
  if (!captchaToken || !captchaAnswer) {
    const message = "Please answer the security question before submitting.";
    refreshCaptcha(message);
    throw new Error(message);
  }

  let leadId: string;
  try {
    const response = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...fields, sourcePath: window.location.pathname, captchaToken, captchaAnswer, contactFax: data.get("contactFax") }),
    });
    const receipt = await response.json().catch(() => null);
    if (!response.ok || receipt?.success !== true || typeof receipt.leadId !== "string" || !receipt.leadId.trim()) {
      throw new Error(typeof receipt?.message === "string" ? receipt.message : "Could not submit your enquiry. Please try again.");
    }
    leadId = receipt.leadId.trim();
  } catch (error) {
    refreshCaptcha(error instanceof Error ? error.message : "Could not submit your enquiry. Please try again.");
    throw error;
  }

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
