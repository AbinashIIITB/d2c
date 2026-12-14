"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { GA_TRACKING_IDS, setGaIds, pageview, trackWhatsAppClick, trackPhoneCall } from "@/lib/gtag";
import { GOOGLE_ADS_TAG_ID } from "@/lib/google-ads";

export function GoogleAnalytics({ ids = GA_TRACKING_IDS, enabled = true }: { ids?: string[]; enabled?: boolean }) {
  const pathname = usePathname();
  const gaIds = Array.from(new Set(ids.map((id) => String(id).trim()).filter(Boolean)));
  // Keep the page-view helper in sync with the CMS-configured IDs.
  setGaIds(enabled ? gaIds : []);
  const initialLoadRef = useRef(true);

  // Track pageviews on client-side SPA route transitions (excluding /admin)
  useEffect(() => {
    if (!enabled || !pathname) return;

    // Skip tracking for admin routes
    if (pathname.startsWith("/admin")) return;

    // On initial page load, the inline script fires the config/pageview.
    // Subsequent client navigations trigger pageview here.
    if (initialLoadRef.current) {
      initialLoadRef.current = false;
      return;
    }

    pageview(pathname, typeof document !== "undefined" ? document.title : undefined);
  }, [enabled, pathname]);

  // Global Delegated Click Tracker for WhatsApp and Phone Calls across ANY page/component
  useEffect(() => {
    if (!enabled) return;
    const handleGlobalClick = (e: MouseEvent) => {
      // Ignore clicks inside admin dashboard
      if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin")) return;

      const target = (e.target as HTMLElement | null)?.closest("a");
      if (!target || !target.href) return;

      const href = target.href.toLowerCase();

      // Detect WhatsApp clicks
      if (href.includes("wa.me") || href.includes("whatsapp.com")) {
        const textLabel =
          target.innerText?.trim() ||
          target.getAttribute("title") ||
          target.getAttribute("aria-label") ||
          "WhatsApp Link";

        trackWhatsAppClick({
          location: textLabel,
        });
      }

      // Detect Phone Call clicks
      if (href.startsWith("tel:")) {
        const phone = target.href.replace("tel:", "").trim();
        const textLabel =
          target.innerText?.trim() ||
          target.getAttribute("title") ||
          target.getAttribute("aria-label") ||
          "Phone Call";

        trackPhoneCall({
          location: textLabel,
          phoneNumber: phone,
        });
      }
    };

    document.addEventListener("click", handleGlobalClick, { capture: true });
    return () => {
      document.removeEventListener("click", handleGlobalClick, { capture: true });
    };
  }, [enabled]);

  if (pathname?.startsWith("/admin")) return null;
  const destinations = enabled ? gaIds : [];

  return (
    <>
      <Script
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_TAG_ID}`}
      />
      <Script
        id="google-analytics-init"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());

            // Only initialize tracking if not on an admin route
            if (!window.location.pathname.startsWith('/admin')) {
              gtag('config', '${GOOGLE_ADS_TAG_ID}');
              ${JSON.stringify(destinations)}.forEach(function (id) {
                gtag('config', id, {
                  page_path: window.location.pathname,
                  send_page_view: true
                });
              });
            }
          `,
        }}
      />
    </>
  );
}
