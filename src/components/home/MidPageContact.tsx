"use client"

import { submitLead } from "@/lib/submit-lead";
import { LeadCaptcha } from "@/components/ui/LeadCaptcha";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react"
import { motion, useInView } from "framer-motion"
import { Send, Phone, MessageCircle } from "lucide-react"
import Link from "next/link"
import { trackLeadSubmission } from "@/lib/gtag"
import { homeDefaults, type HomeContent } from "@/content/home.defaults"

export function MidPageContact({ content = homeDefaults.contact }: { content?: HomeContent["contact"] } = {}) {
  const router = useRouter();
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: "-80px" })

  const [formData, setFormData] = useState({ name: "", phone: "" })
  const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle")

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (status !== "idle") return
    setStatus("submitting")
    
    try {
      await submitLead({
        formType: "Homepage Free Counseling",
        leadType: "Free Counselling",
        name: formData.name,
        phone: formData.phone,
        message: "Requested free counseling from Homepage mid-section.",
      }, e.currentTarget);
      
      trackLeadSubmission({
        formType: "Free Counselling",
      });

      setStatus("success")
      setFormData({ name: "", phone: "" })
      router.replace("/thank-you")
    } catch (error) {
      console.error(error);
      setStatus("idle");
    }
  }

  return (
    <section className="py-16 md:py-24 bg-d2c-ice relative overflow-hidden" ref={ref}>
      {/* Background decorations */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-white/60 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-d2c-sky/5 rounded-full blur-3xl" />
      </div>

      <div className="content-boundary relative z-10">
        <div className="grid lg:grid-cols-2 gap-12 md:gap-16 items-center">
          {/* Left — copy */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
            transition={{ duration: 0.6 }}
          >
            <div className="flex items-center gap-2 mb-5">
              <div className="h-px w-8 bg-d2c-royal" />
              <span className="text-d2c-royal font-semibold text-sm tracking-widest uppercase">
                {content.eyebrow}
              </span>
            </div>

            <h2 className="text-3xl md:text-5xl font-sora font-bold text-d2c-navy mb-6 leading-[1.15]">
              {content.headingPrefix}{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-d2c-royal to-d2c-sky">
                {content.headingHighlight}
              </span>
            </h2>

            <p className="text-d2c-muted text-lg leading-relaxed mb-8 max-w-lg">
              {content.description}
            </p>

            {/* Quick contact options */}
            <div className="flex flex-col sm:flex-row gap-4">
              <Link
                href={content.whatsappButton.href}
                target={content.whatsappButton.newTab ? "_blank" : undefined}
                className="inline-flex items-center gap-2 px-5 py-3 bg-d2c-success text-white font-semibold text-sm rounded-xl hover:bg-d2c-success/90 transition-colors shadow-md"
              >
                <MessageCircle className="w-4 h-4 fill-current" />
                {content.whatsappButton.label}
              </Link>
              <Link
                href={content.callButton.href}
                target={content.callButton.newTab ? "_blank" : undefined}
                className="inline-flex items-center gap-2 px-5 py-3 bg-white text-d2c-navy font-semibold text-sm rounded-xl border border-gray-200 hover:border-d2c-royal/30 hover:bg-d2c-ice transition-all shadow-sm"
              >
                <Phone className="w-4 h-4" />
                {content.callButton.label}
              </Link>
            </div>
          </motion.div>

          {/* Right — form card */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
            transition={{ duration: 0.6, delay: 0.15 }}
          >
            <div className="bg-white rounded-2xl p-8 md:p-10 shadow-xl shadow-d2c-navy/5 border border-gray-100">
              <h3 className="text-xl font-sora font-bold text-d2c-navy mb-6">
                {content.formTitle}
              </h3>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-d2c-navy mb-2">
                    {content.nameLabel}
                  </label>
                  <input
                    required
                    type="text"
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-d2c-royal focus:ring-2 focus:ring-d2c-royal/20 outline-none transition-all text-d2c-text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder={content.namePlaceholder}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-d2c-navy mb-2">
                    {content.phoneLabel}
                  </label>
                  <input
                    required
                    type="tel"
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-d2c-royal focus:ring-2 focus:ring-d2c-royal/20 outline-none transition-all text-d2c-text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder={content.phonePlaceholder}
                  />
                </div>

                <LeadCaptcha />
                <button
                  type="submit"
                  disabled={status === "submitting" || status === "success"}
                  className={`w-full py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all text-base ${
                    status === "success"
                      ? "bg-d2c-success text-white"
                      : "bg-d2c-navy hover:bg-d2c-royal text-white shadow-lg focus:ring-4 focus:ring-d2c-royal/30"
                  }`}
                >
                  {status === "submitting" ? (
                    <span className="flex items-center gap-2">
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      {content.sendingLabel}
                    </span>
                  ) : status === "success" ? (
                    content.successLabel
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      {content.submitLabel}
                    </>
                  )}
                </button>
              </form>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
