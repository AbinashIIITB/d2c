import Script from "next/script";

const CONTAINER_ID = "GTM-5RDD5PM3";

export function GoogleTagManagerScript() {
  return (
    <Script id="direct2campus-gtm" strategy="beforeInteractive">
      {`
        if (!location.pathname.startsWith('/admin')) {
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
          const container = document.createElement('script');
          container.async = true;
          container.src = 'https://www.googletagmanager.com/gtm.js?id=${CONTAINER_ID}';
          document.head.appendChild(container);

          window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
        }
      `}
    </Script>
  );
}

export function GoogleTagManagerFallback() {
  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${CONTAINER_ID}`}
        title="Google Tag Manager"
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
      />
    </noscript>
  );
}
