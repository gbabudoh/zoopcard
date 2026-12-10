"use client";

import { useEffect } from "react";
import Script from "next/script";

const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID || "zqnqj14tc3";
const CONSENT_KEY = "zoopcard-consent-v1";
const CONSENT_EVENT = "zoopcard-consent-change";

function syncClarityConsent() {
  if (typeof window === "undefined") return;
  const w = window as unknown as { clarity?: (...args: unknown[]) => void };
  if (typeof w.clarity !== "function") return;
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { analytics?: boolean };
    w.clarity("consent", Boolean(parsed?.analytics));
  } catch {
    // Ignore malformed storage entries.
  }
}

export default function MicrosoftClarity() {
  useEffect(() => {
    syncClarityConsent();
    window.addEventListener(CONSENT_EVENT, syncClarityConsent);
    window.addEventListener("storage", syncClarityConsent);
    return () => {
      window.removeEventListener(CONSENT_EVENT, syncClarityConsent);
      window.removeEventListener("storage", syncClarityConsent);
    };
  }, []);

  if (!CLARITY_ID) return null;

  return (
    <Script
      id="microsoft-clarity"
      strategy="afterInteractive"
      onLoad={syncClarityConsent}
    >
      {`(function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", "${CLARITY_ID}");`}
    </Script>
  );
}
