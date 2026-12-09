"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ShieldCheck, SlidersHorizontal, X } from "lucide-react";

const CONSENT_KEY = "zoopcard-consent-v1";
const CONSENT_EVENT = "zoopcard-consent-change";
const OPEN_EVENT = "zoopcard-consent-open";

export interface ConsentRecord {
  version: 1;
  necessary: true;
  analytics: boolean;
  personalization: boolean;
  updatedAt: string;
}

let cachedRawConsent: string | null = null;
let cachedParsedConsent: ConsentRecord | null = null;

function readConsent(): ConsentRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (raw === cachedRawConsent) return cachedParsedConsent;
    cachedRawConsent = raw;
    if (!raw) {
      cachedParsedConsent = null;
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<ConsentRecord>;
    if (parsed && parsed.version === 1) {
      cachedParsedConsent = {
        version: 1,
        necessary: true,
        analytics: !!parsed.analytics,
        personalization: !!parsed.personalization,
        updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
      };
      return cachedParsedConsent;
    }
    cachedParsedConsent = null;
    return null;
  } catch {
    return null;
  }
}

function saveConsent(analytics: boolean, personalization: boolean) {
  const record: ConsentRecord = {
    version: 1,
    necessary: true,
    analytics,
    personalization,
    updatedAt: new Date().toISOString(),
  };
  try {
    const raw = JSON.stringify(record);
    cachedRawConsent = raw;
    cachedParsedConsent = record;
    window.localStorage.setItem(CONSENT_KEY, raw);
  } catch {
    // Ignore storage access errors.
  }
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

function subscribeConsent(callback: () => void) {
  window.addEventListener(CONSENT_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CONSENT_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function readHydrated(): boolean {
  return typeof window !== "undefined";
}

function subscribeNoop() {
  return () => {};
}

export function openCookieSettings() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(OPEN_EVENT));
  }
}

export function CookieSettingsTrigger({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={openCookieSettings}
      className={className ?? "hover:text-text-primary transition-colors cursor-pointer"}
    >
      Cookie settings
    </button>
  );
}

export default function CookieConsentBanner() {
  const hydrated = useSyncExternalStore(subscribeNoop, readHydrated, () => false);
  const storedConsent = useSyncExternalStore(subscribeConsent, readConsent, () => null);

  const [manualOpen, setManualOpen] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [personalization, setPersonalization] = useState(false);

  // Listen for footer "Cookie settings" clicks
  useSyncExternalStore(
    (cb) => {
      const handler = () => {
        const current = readConsent();
        setAnalytics(!!current?.analytics);
        setPersonalization(!!current?.personalization);
        setCustomizing(true);
        setManualOpen(true);
        cb();
      };
      window.addEventListener(OPEN_EVENT, handler);
      return () => window.removeEventListener(OPEN_EVENT, handler);
    },
    () => manualOpen,
    () => false
  );

  if (!hydrated) return null;
  if (storedConsent && !manualOpen) return null;

  function handleAcceptAll() {
    saveConsent(true, true);
    setManualOpen(false);
    setCustomizing(false);
  }

  function handleEssentialOnly() {
    saveConsent(false, false);
    setManualOpen(false);
    setCustomizing(false);
  }

  function handleSavePreferences() {
    saveConsent(analytics, personalization);
    setManualOpen(false);
    setCustomizing(false);
  }

  return (
    <aside
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed bottom-20 right-4 left-4 sm:left-auto sm:w-[360px] lg:bottom-4 z-50 bg-card border border-border rounded-2xl p-4"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-subtle border border-border flex items-center justify-center text-accent flex-shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
          </div>
          <h2 className="text-sm font-bold text-text-primary">Privacy &amp; cookies</h2>
        </div>

        {storedConsent && (
          <button
            type="button"
            onClick={() => {
              setManualOpen(false);
              setCustomizing(false);
            }}
            aria-label="Close cookie preferences"
            className="p-1 rounded-full text-muted hover:text-text-primary hover:bg-subtle transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <p className="text-xs text-text-secondary leading-relaxed mb-3">
        We use essential cookies for sign-in and theme settings. Optional cookies help improve
        zoopcard and stay off unless you opt in.{" "}
        <Link href="/privacy" className="underline text-text-primary hover:text-accent">
          Privacy Policy
        </Link>
      </p>

      {customizing && (
        <div className="mb-3 rounded-xl bg-subtle border border-border divide-y divide-border px-3">
          <div className="py-2.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-text-primary">Strictly necessary</p>
              <p className="text-[11px] text-muted">Auth session, security, theme</p>
            </div>
            <span className="text-[11px] font-medium text-badge-open-text bg-badge-open-bg px-2 py-0.5 rounded-full">
              Always on
            </span>
          </div>

          <label className="py-2.5 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-text-primary">Analytics</p>
              <p className="text-[11px] text-muted">Anonymous performance metrics</p>
            </div>
            <input
              type="checkbox"
              checked={analytics}
              onChange={(e) => setAnalytics(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)] rounded cursor-pointer"
            />
          </label>

          <label className="py-2.5 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-text-primary">Personalization</p>
              <p className="text-[11px] text-muted">Topic &amp; creator suggestions</p>
            </div>
            <input
              type="checkbox"
              checked={personalization}
              onChange={(e) => setPersonalization(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)] rounded cursor-pointer"
            />
          </label>
        </div>
      )}

      {customizing ? (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleEssentialOnly}
            className="px-3 py-1.5 rounded-full bg-subtle border border-border text-xs font-medium text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer"
          >
            Essential only
          </button>
          <button
            type="button"
            onClick={handleSavePreferences}
            className="px-4 py-1.5 rounded-full bg-cta-dark hover:bg-cta-dark-hover text-cta-dark-text text-xs font-semibold transition-colors cursor-pointer"
          >
            Save preferences
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setCustomizing(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium text-muted hover:text-text-primary hover:bg-subtle transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3 h-3" />
            Customize
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleEssentialOnly}
              className="px-3 py-1.5 rounded-full bg-subtle border border-border text-xs font-semibold text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer"
            >
              Essential only
            </button>
            <button
              type="button"
              onClick={handleAcceptAll}
              className="px-3.5 py-1.5 rounded-full bg-cta-dark hover:bg-cta-dark-hover text-cta-dark-text text-xs font-semibold transition-colors cursor-pointer"
            >
              Accept all
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
