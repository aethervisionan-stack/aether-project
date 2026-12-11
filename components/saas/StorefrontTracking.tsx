"use client";

import Script from "next/script";
import {
  normalizeGa4MeasurementId,
  normalizeMetaPixelId,
} from "@/lib/saas/storefront-tracking";

type Props = {
  metaPixelId?: string | null;
  ga4MeasurementId?: string | null;
};

/**
 * Injects official Meta Pixel + gtag (GA4) when IDs are set for the store.
 * PageView is fired by the official base snippets (fbq track + gtag config).
 */
export function StorefrontTracking({
  metaPixelId: metaRaw,
  ga4MeasurementId: ga4Raw,
}: Props) {
  const metaPixelId = normalizeMetaPixelId(metaRaw);
  const ga4MeasurementId = normalizeGa4MeasurementId(ga4Raw);

  if (!metaPixelId && !ga4MeasurementId) return null;

  return (
    <>
      {metaPixelId ? (
        <>
          <Script id={`meta-pixel-init-${metaPixelId}`} strategy="afterInteractive">
            {`
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${metaPixelId}');
fbq('track','PageView');
            `.trim()}
          </Script>
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              height="1"
              width="1"
              style={{ display: "none" }}
              src={`https://www.facebook.com/tr?id=${metaPixelId}&ev=PageView&noscript=1`}
              alt=""
            />
          </noscript>
        </>
      ) : null}

      {ga4MeasurementId ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${ga4MeasurementId}`}
            strategy="afterInteractive"
          />
          <Script id={`ga4-init-${ga4MeasurementId}`} strategy="afterInteractive">
            {`
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${ga4MeasurementId}');
            `.trim()}
          </Script>
        </>
      ) : null}
    </>
  );
}
