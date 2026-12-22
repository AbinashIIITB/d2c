"use client"

import { submitLead } from "@/lib/submit-lead";
import { LeadCaptcha } from "@/components/ui/LeadCaptcha";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, PhoneCall, MessageCircle } from "lucide-react"
import { trackLeadSubmission } from "@/lib/gtag"
import { useSiteContent, whatsappHref } from "@/components/cms/SiteContentProvider"

export function CallbackModal({ isOpen, onClose, initialPhone = "" }: { isOpen: boolean, onClose: () => void, initialPhone?: string }) {
  const router = useRouter();
  const { site, modals } = useSiteContent()
  const m = modals.callback
  const [formData, setFormData] = useState({ name: "", phone: initialPhone, course: "" })
  const [status, setStatus] = useState<"IDLE" | "SUBMITTING" | "SUCCESS" | "ERROR">("IDLE")

  useEffect(() => {
    if (isOpen) {
      setFormData(prev => ({ ...prev, phone: initialPhone }));
      setStatus("IDLE");
    }
  }, [isOpen, initialPhone]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (status !== "IDLE") return
    setStatus("SUBMITTING")
    
    try {
      await submitLead({
        formType: "Callback Request",
        leadType: formData.course ? `${formData.course} Callback` : "Free Counselling",
        course: formData.course,
        name: formData.name,
        phone: formData.phone,
        message: `Free Counselling callback requested. Course: ${formData.course}`,
      }, e.currentTarget);
      
      trackLeadSubmission({
        formType: "Callback Request",
        course: formData.course,
      });

      setStatus("SUCCESS")
      setFormData({ name: "", phone: "", course: "" })
      router.replace("/thank-you")
      onClose()
    } catch (error) {
      console.error(error);
      setStatus("ERROR");
      setTimeout(() => setStatus("IDLE"), 3000);
    }
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pointer-events-auto">
        {/* Backdrop */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-d2c-navy/80 backdrop-blur-sm"
        />

        {/* Modal */}
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 20 }}
          className="bg-white rounded-3xl shadow-2xl overflow-hidden relative z-10 w-full max-w-md"
        >
          {/* Header */}
          <div className="bg-d2c-navy p-6 md:p-8 text-center relative border-b-4 border-d2c-royal">
            <button 
              onClick={onClose}
              className="absolute top-4 right-4 p-2 text-white/50 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="w-16 h-16 mx-auto bg-d2c-royal/20 rounded-full flex items-center justify-center mb-4">
              <PhoneCall className="w-8 h-8 text-d2c-royal animate-pulse" />
            </div>
            <h3 className="text-2xl font-sora font-bold text-white mb-2">{m.title}</h3>
            <p className="text-d2c-sky text-sm">{m.subtitle}</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 md:p-8 flex flex-col gap-6">
            {status === "SUCCESS" ? (
              <div className="py-12 text-center text-d2c-success flex flex-col items-center gap-4">
                <div className="w-16 h-16 bg-d2c-success/10 rounded-full flex items-center justify-center text-3xl font-bold">✓</div>
                <h4 className="font-sora font-bold text-xl text-d2c-navy">{m.successTitle}</h4>
                <p className="text-d2c-muted">{m.successText}</p>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-sm font-semibold text-d2c-navy mb-2">{m.nameLabel}</label>
                  <input 
                    required
                    type="text" 
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-200 text-d2c-navy focus:border-d2c-royal focus:ring-2 focus:ring-d2c-royal/20 outline-none transition-all"
                    placeholder={m.namePlaceholder}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-d2c-navy mb-2">{m.courseLabel}</label>
                  <input 
                    required
                    type="text" 
                    value={formData.course}
                    onChange={(e) => setFormData(prev => ({ ...prev, course: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-200 text-d2c-navy focus:border-d2c-royal focus:ring-2 focus:ring-d2c-royal/20 outline-none transition-all"
                    placeholder={m.coursePlaceholder}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-d2c-navy mb-2">{m.phoneLabel}</label>
                  <input 
                    required
                    type="tel" 
                    pattern="[0-9]{10}"
                    value={formData.phone}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-200 text-d2c-navy focus:border-d2c-royal focus:ring-2 focus:ring-d2c-royal/20 outline-none transition-all"
                    placeholder={m.phonePlaceholder}
                  />
                </div>
                <LeadCaptcha />
                <button 
                  type="submit"
                  disabled={status === "SUBMITTING"}
                  className="w-full mt-2 py-4 bg-d2c-royal text-white font-semibold text-lg hover:bg-d2c-navy transition-colors disabled:opacity-70 disabled:cursor-not-allowed shadow-xl shadow-d2c-royal/20"
                >
                  {status === "SUBMITTING" ? m.submittingLabel : m.submitLabel}
                </button>

                <div className="relative flex items-center pt-2">
                  <div className="flex-grow border-t border-gray-200"></div>
                  <span className="flex-shrink-0 mx-4 text-d2c-muted text-sm font-semibold">{m.orLabel}</span>
                  <div className="flex-grow border-t border-gray-200"></div>
                </div>
                
                <div className="flex gap-4 w-full">
                  <a
                    href={`tel:${site.contact.phoneTel}`}
                    className="flex-1 flex items-center justify-center gap-2 py-3 bg-d2c-navy text-white font-semibold hover:bg-d2c-navy/90 transition-colors"
                  >
                    <PhoneCall className="w-5 h-5" />
                    {m.callLabel}
                  </a>
                  <a
                    href={whatsappHref(site.contact.whatsappNumber, site.contact.whatsappMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-2 py-3 bg-[#25D366] text-white font-semibold hover:bg-[#25D366]/90 transition-colors"
                  >
                    <MessageCircle className="w-5 h-5 fill-current" />
                    {m.whatsappLabel}
                  </a>
                </div>
              </>
            )}
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
