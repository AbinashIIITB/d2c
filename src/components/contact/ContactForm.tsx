"use client";

import { useEffect, useId, useState } from "react";
import { Send } from "lucide-react";
import { CmsIcon } from "@/components/cms/CmsIcon";
import { trackLeadSubmission } from "@/lib/gtag";
import type { ContactContent } from "@/content/contact";

const COURSE_OPTIONS = ["B.Tech", "MBA", "BBA", "BCA", "MCA", "MBBS", "Other"];
const EMPTY_FORM = { name: "", email: "", phone: "", message: "", course: "" };

export function ContactForm({ form, compact = false }: {
  form: ContactContent["form"];
  compact?: boolean;
}) {
  const formType = compact ? "Welcome Contact Popup" : "Contact Us Page Form";
  const id = useId();
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "submitting" || status === "success") return;
    setStatus("submitting");

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          course: formData.course || undefined,
          formType,
        }),
      });

      if (!response.ok) throw new Error("Submission failed");
      const receipt = await response.json();
      if (receipt?.success !== true || typeof receipt.leadId !== "string" || !receipt.leadId.trim()) {
        throw new Error("Missing lead confirmation");
      }

      trackLeadSubmission({
        formType,
        course: formData.course || undefined,
      });

      setStatus("success");
      setFormData(EMPTY_FORM);
    } catch {
      setStatus("error");
    }
  };

  useEffect(() => {
    if (status !== "success" || compact) return;
    const timer = window.setTimeout(() => setStatus("idle"), 5000);
    return () => window.clearTimeout(timer);
  }, [status, compact]);

  return (
    <form onSubmit={handleSubmit} className={compact ? "space-y-4" : "space-y-6"}>
      <div className={compact ? "grid sm:grid-cols-2 gap-4" : "grid md:grid-cols-2 gap-6"}>
        <div>
          <label htmlFor={`${id}-name`} className="block text-sm font-semibold text-d2c-navy mb-2">{form.nameLabel}</label>
          <input
            required
            type="text"
            autoComplete="name"
            maxLength={250}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-d2c-royal focus:ring-2 focus:ring-d2c-royal/20 outline-none transition-all"
            id={`${id}-name`}
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder={form.namePlaceholder}
          />
        </div>
        <div>
          <label htmlFor={`${id}-phone`} className="block text-sm font-semibold text-d2c-navy mb-2">{form.phoneLabel}</label>
          <input
            required
            type="tel"
            autoComplete="tel"
            maxLength={40}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-d2c-royal focus:ring-2 focus:ring-d2c-royal/20 outline-none transition-all"
            id={`${id}-phone`}
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            placeholder={form.phonePlaceholder}
          />
        </div>
      </div>
      <div className={compact ? "grid sm:grid-cols-2 gap-4" : undefined}>
        <div>
          <label htmlFor={`${id}-email`} className="block text-sm font-semibold text-d2c-navy mb-2">{form.emailLabel}</label>
          <input
            type="email"
            autoComplete="email"
            maxLength={250}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-d2c-royal focus:ring-2 focus:ring-d2c-royal/20 outline-none transition-all"
            id={`${id}-email`}
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder={form.emailPlaceholder}
          />
        </div>
        {compact && (
          <div>
            <label htmlFor={`${id}-course`} className="block text-sm font-semibold text-d2c-navy mb-2">
              Course (required)
            </label>
            <select
              id={`${id}-course`}
              name="course"
              required
              value={formData.course}
              onChange={(e) => setFormData({ ...formData, course: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white focus:border-d2c-royal focus:ring-2 focus:ring-d2c-royal/20 outline-none transition-all"
            >
              <option value="" disabled>Select a course</option>
              {COURSE_OPTIONS.map((course) => <option key={course} value={course}>{course}</option>)}
            </select>
          </div>
        )}
      </div>
      <div>
        <label htmlFor={`${id}-message`} className="block text-sm font-semibold text-d2c-navy mb-2">{form.messageLabel}</label>
        <textarea
          rows={compact ? 3 : 4}
          maxLength={4000}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-d2c-royal focus:ring-2 focus:ring-d2c-royal/20 outline-none transition-all resize-none"
          id={`${id}-message`}
          value={formData.message}
          onChange={(e) => setFormData({ ...formData, message: e.target.value })}
          placeholder={form.messagePlaceholder}
        />
      </div>

      {status === "error" && (
        <p role="alert" className="text-sm text-red-700">We couldn&apos;t send your message. Please try again.</p>
      )}
      <span role="status" className="sr-only">{status === "success" ? form.successLabel : ""}</span>

      <button
        type="submit"
        disabled={status === "submitting" || status === "success"}
        className={`w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${
          status === "success"
            ? "bg-d2c-success text-white"
            : "bg-d2c-navy hover:bg-d2c-royal text-white shadow-lg focus:ring-4 focus:ring-d2c-royal/30"
        }`}
      >
        {status === "submitting" ? (
          <span className="flex items-center gap-2">
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> {form.sendingLabel}
          </span>
        ) : status === "success" ? (
          form.successLabel
        ) : (
          <>
            <CmsIcon name={form.submitIcon} known={{ send: Send }} fallback={Send} className="w-5 h-5" /> {form.submitLabel}
          </>
        )}
      </button>
    </form>
  );
}
