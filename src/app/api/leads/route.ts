import { NextResponse } from "next/server";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { callGoogleSheets, isGoogleSheetsConfigured } from "@/lib/google-sheets";
import { readLocalLeads, writeLocalLeads, type Lead } from "@/lib/local-leads";
import { isTelegramConfigured, sendTelegramLeadNotification } from "@/lib/telegram";
import { addLeadSource, submissionPath } from "@/lib/lead-source";
import { verifyLeadCaptcha } from "@/lib/lead-captcha";

function inferCategory(course: string, formType: string, message: string): string {
  const combined = `${course} ${formType} ${message}`.toLowerCase();
  if (combined.includes("b.tech") || combined.includes("btech") || combined.includes("engineering") || combined.includes("cse") || combined.includes("wbjee") || combined.includes("jee")) {
    return "B.Tech";
  }
  if (combined.includes("mba") || combined.includes("pgdm") || combined.includes("b-school") || /\b(cat|mat)\b/.test(combined)) {
    return "MBA";
  }
  if (combined.includes("mbbs") || combined.includes("bds") || combined.includes("neet") || combined.includes("medical")) {
    return "Medical / MBBS";
  }
  if (combined.includes("callback") || formType.toLowerCase().includes("callback")) {
    return "Callback";
  }
  if (combined.includes("college") || formType.toLowerCase().includes("college")) {
    return "College Query";
  }
  if (combined.includes("exam") || formType.toLowerCase().includes("exam")) {
    return "Exam Query";
  }
  return "General Enquiry";
}

export async function POST(req: Request) {
  const data: unknown = await req.json().catch(() => null);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return NextResponse.json({ success: false, message: "Invalid submission." }, { status: 400 });
  }
  const fields = data as Record<string, unknown>;
  const value = (field: string, maxLength = 250) =>
    typeof fields[field] === "string" ? fields[field].trim().slice(0, maxLength) : "";

  const name = value("name") || [value("firstName"), value("lastName")].filter(Boolean).join(" ");
  const phone = value("phone", 40);
  if (!name || !phone) {
    return NextResponse.json({ success: false, message: "Name and phone are required." }, { status: 400 });
  }

  const formType = value("formType") || value("leadType") || "Application Form";
  const course = value("course") || value("targetCourse");
  if (formType === "Welcome Contact Popup" && !course) {
    return NextResponse.json({ success: false, message: "Choose a course to continue." }, { status: 400 });
  }
  if (value("contactFax")) {
    return NextResponse.json({ success: false, message: "Security check failed. Please try again." }, { status: 400 });
  }
  let id: string | null;
  try {
    id = verifyLeadCaptcha(fields.captchaToken, fields.captchaAnswer);
  } catch {
    return NextResponse.json({ success: false, message: "Security question unavailable. Please try again." }, { status: 503 });
  }
  if (!id) {
    return NextResponse.json({ success: false, message: "Incorrect or expired security answer. Please answer the new question." }, { status: 400 });
  }
  const college = value("interestedCollege") || value("college");
  const message = value("message", 4000);
  const category = inferCategory(course, formType, message);
  const createdAt = new Date().toISOString();
  const lead: Lead = {
    id,
    name,
    phone,
    email: value("email"),
    formType,
    leadType: formType,
    course,
    category,
    interestedCollege: college,
    exam: value("exam"),
    message: [course && `Course: ${course}`, message].filter(Boolean).join(" | "),
    submittedAt: createdAt,
    created_at: createdAt,
    status: "New",
    notes: "",
  };

  const destinations: Promise<unknown>[] = [];
  const storedLead = { ...lead, message: addLeadSource(lead.message || "", submissionPath(req, fields.sourcePath)) };
  if (isSupabaseConfigured) {
    destinations.push((async () => {
      const { error } = await supabaseAdmin.from("leads").insert({
        id,
        name,
        phone,
        email: lead.email,
        lead_type: formType,
        interested_college: college,
        message: storedLead.message,
        status: lead.status,
        created_at: createdAt,
      });
      if (error) throw new Error("Supabase rejected the lead.");
    })());
  }
  if (isGoogleSheetsConfigured()) {
    destinations.push(callGoogleSheets({ ...storedLead, action: "create" }));
  }
  if (destinations.length === 0 && process.env.NODE_ENV !== "production") {
    destinations.push(Promise.resolve().then(() => {
      const existing = readLocalLeads();
      if (!existing.some((lead) => lead.id === id)) writeLocalLeads([storedLead, ...existing]);
    }));
  }

  const results = await Promise.allSettled(destinations);
  if (results.some((result) => result.status === "rejected")) {
    console.warn("One or more destinations could not save a D2C lead.", id);
  }
  if (!results.some((result) => result.status === "fulfilled")) {
    return NextResponse.json({ success: false, message: "Could not save your enquiry. Please try again." }, { status: 503 });
  }

  if (isTelegramConfigured()) {
    try {
      await sendTelegramLeadNotification(lead);
    } catch (error) {
      console.warn("Telegram notification failed for D2C lead.", id, error);
    }
  }

  return NextResponse.json({ success: true, leadId: id, category });
}
