import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Phone } from "lucide-react";
import { getContent } from "@/lib/cms/content";
import type { SiteContent } from "@/content/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Thank You | Direct2Campus",
  description: "Your admission enquiry has been received by Direct2Campus.",
  robots: { index: false, follow: false },
};

export default async function ThankYouPage() {
  const site = await getContent<SiteContent>("site");

  return (
    <section className="bg-d2c-ice px-4 pb-20 pt-32 md:pb-28 md:pt-40">
      <div className="mx-auto max-w-2xl rounded-3xl border border-gray-200 bg-white px-6 py-12 text-center shadow-sm sm:px-12 sm:py-16">
        <div className="mx-auto mb-6 flex size-20 items-center justify-center rounded-full bg-green-50 text-d2c-success">
          <CheckCircle2 className="size-11" aria-hidden="true" />
        </div>
        <h1 className="font-sora text-3xl font-bold tracking-tight text-d2c-navy sm:text-4xl">
          Thank you for your enquiry!
        </h1>
        <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-d2c-muted">
          We have received your details. Our admission counselling team will get in touch with you to discuss your options and the next steps.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-d2c-navy px-6 py-3.5 font-semibold text-white transition-colors hover:bg-d2c-royal"
          >
            Back to home <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link
            href="/colleges"
            className="inline-flex items-center justify-center rounded-xl border border-gray-200 px-6 py-3.5 font-semibold text-d2c-navy transition-colors hover:bg-d2c-ice"
          >
            Explore colleges
          </Link>
        </div>

        <div className="mt-8 border-t border-gray-100 pt-6">
          <p className="text-sm text-d2c-muted">Need to speak to a counsellor sooner?</p>
          <a
            href={`tel:${site.contact.phoneTel}`}
            className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-d2c-royal hover:underline"
          >
            <Phone className="size-4" aria-hidden="true" /> {site.contact.phoneDisplay}
          </a>
        </div>
      </div>
    </section>
  );
}
