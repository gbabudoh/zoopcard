"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Globe, Lock, Users, X } from "lucide-react";

const modes = [
  {
    icon: Globe,
    badgeClass: "bg-badge-open-bg text-badge-open-text",
    label: "Open",
    desc: "Anyone can join the conversation publicly",
  },
  {
    icon: Lock,
    badgeClass: "bg-badge-closed-bg text-badge-closed-text",
    label: "Closed",
    desc: "You approve every reply before it goes live",
  },
  {
    icon: Users,
    badgeClass: "bg-badge-circle-bg text-badge-circle-text",
    label: "Circle",
    desc: "Only your followers can respond",
  },
];

const noopSubscribe = () => () => {};

/** One-time welcome pop-up, remembered per user in localStorage. */
export default function OnboardingModal({ userId }: { userId: string }) {
  const storageKey = `zoopcard-onboarded:${userId}`;
  const [dismissed, setDismissed] = useState(false);
  const seen = useSyncExternalStore(
    noopSubscribe,
    () => {
      try {
        return localStorage.getItem(storageKey) === "1";
      } catch {
        return true; // Storage unavailable — skip onboarding.
      }
    },
    () => true
  );
  const open = !seen && !dismissed;

  function dismiss() {
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      // Ignore storage errors.
    }
    fetch("/api/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "complete_onboarding" }),
      keepalive: true,
    }).catch(() => {});
    setDismissed(true);
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="relative w-full max-w-md bg-card border border-border rounded-2xl p-6 space-y-5 shadow-xl">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close"
          className="absolute top-3 right-3 p-1.5 rounded-full text-text-muted hover:bg-subtle hover:text-text-primary cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1">
          <h2 id="onboarding-title" className="text-xl font-bold tracking-tight text-text-primary">
            Welcome to zoopcard!
          </h2>
          <p className="text-sm text-accent font-semibold">Conversations on your terms.</p>
        </div>

        <div className="space-y-2">
          <p className="text-sm text-text-primary">👋 Here&apos;s the quick breakdown:</p>
          <ul className="space-y-2">
            {modes.map((m) => (
              <li key={m.label} className="flex items-start gap-3">
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${m.badgeClass}`}
                >
                  <m.icon className="w-3.5 h-3.5" />
                </span>
                <p className="text-sm text-text-secondary leading-relaxed">
                  <strong className="text-text-primary">{m.label}</strong> – {m.desc}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-muted leading-relaxed">
          All replies live in clean card rails instead of messy nested threads. No outrage
          algorithms. Just calmer, more intentional socialising.
        </p>

        <div className="space-y-2">
          <p className="text-sm font-semibold text-text-primary">Ready to make your first zoop?</p>
          <div className="flex gap-2">
            <Link
              href="/compose"
              onClick={dismiss}
              className="flex-1 py-2.5 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-semibold text-center transition-colors"
            >
              Make my first zoop
            </Link>
            <button
              type="button"
              onClick={dismiss}
              className="px-4 py-2.5 rounded-full bg-subtle border border-border text-sm font-semibold text-text-primary cursor-pointer"
            >
              Maybe later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
