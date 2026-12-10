"use client";

import { useEffect } from "react";
import Script from "next/script";

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "G-LXLE3NJ641";
const CONSENT_KEY = "zoopcard-consent-v1";
const CONSENT_EVENT = "zoopcard-consent-change";

function syncGaConsent() {
  if (typeof window === "undefined") return;
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  if (typeof w.gtag !== "function") return;
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { analytics?: boolean };
    w.gtag("consent", "update", {
      analytics_storage: parsed?.analytics ? "granted" : "denied",
    });
  } catch {
    // Ignore malformed storage entries.
  }
}

export default function GoogleAnalytics() {
  useEffect(() => {
    syncGaConsent();
    window.addEventListener(CONSENT_EVENT, syncGaConsent);
    window.addEventListener("storage", syncGaConsent);
    return () => {
      window.removeEventListener(CONSENT_EVENT, syncGaConsent);
      window.removeEventListener("storage", syncGaConsent);
    };
  }, []);

  if (!GA_MEASUREMENT_ID) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`}
        strategy="afterInteractive"
        onLoad={syncGaConsent}
      />
      <Script id="google-analytics" strategy="afterInteractive" onLoad={syncGaConsent}>
        {`window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        window.gtag = gtag;
        gtag('js', new Date());
        gtag('config', '${GA_MEASUREMENT_ID}');`}
      </Script>
    </>
  );
}
