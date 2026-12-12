import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, CheckCircle2, AlertTriangle } from "lucide-react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { CookieSettingsTrigger } from "@/components/legal/CookieConsentBanner";
import { InfoSectionList } from "@/components/legal/InfoPage";
import {
  ENFORCEMENT_LADDER,
  PERMISSIBLE_PRINCIPLES,
  VIOLATION_RULES,
} from "@/lib/safety";

export const metadata: Metadata = {
  title: "Community Guidelines & Violation Policies",
  description:
    "zoopcard Community Guidelines: intentional, thoughtful conversation. Respect every poster's Open, Closed, or Circle boundaries.",
  alternates: { canonical: "/guidelines" },
};

export default function GuidelinesPage() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <header className="w-full max-w-4xl mx-auto px-6 py-5 flex items-center justify-between border-b border-border">
        <Link
          href="/welcome"
          className="inline-flex items-center gap-2 text-sm font-medium text-text-primary hover:text-accent transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to zoopcard</span>
        </Link>
        <ThemeToggle variant="compact" />
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-10 space-y-10">
        <section className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-accent-tint text-accent">
            <ShieldCheck className="w-3.5 h-3.5" />
            Community Guidelines
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">
            Intentional, thoughtful conversation
          </h1>
          <p className="text-sm text-text-secondary max-w-2xl leading-relaxed">
            Everyone gets to set the rules for their own zoops, and we all respect those
            boundaries.
          </p>
        </section>

        <InfoSectionList slug="guidelines" />

        <h2 className="text-xl font-bold tracking-tight text-text-primary pt-2">
          Detailed violation rules &amp; enforcement
        </h2>

        {/* Permissible Principles */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-text-primary flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-badge-open-text" />
            What Is Permissible
          </h2>
          <div className="grid sm:grid-cols-3 gap-4">
            {PERMISSIBLE_PRINCIPLES.map((p) => (
              <div key={p.title} className="bg-card border border-border rounded-2xl p-5 space-y-1.5">
                <h3 className="text-sm font-bold text-text-primary">{p.title}</h3>
                <p className="text-xs text-muted leading-relaxed">{p.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Violation Matrix */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-text-primary flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-badge-closed-text" />
            Violations &amp; Prohibited Conduct
          </h2>
          <div className="bg-card border border-border rounded-2xl divide-y divide-border">
            {VIOLATION_RULES.map((rule) => (
              <div key={rule.category} className="p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-text-primary">{rule.label}</h3>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-badge-closed-bg text-badge-closed-text">
                    {rule.defaultSeverity} SEVERITY
                  </span>
                </div>
                <p className="text-xs text-text-secondary leading-relaxed">
                  <strong className="text-text-primary">Not allowed:</strong> {rule.prohibited}
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  <strong className="text-text-primary">Permissible context:</strong>{" "}
                  {rule.permissible}
                </p>
                <p className="text-xs font-medium text-accent">
                  Action: {rule.enforcement}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Enforcement Ladder */}
        <section className="bg-card border border-border rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-text-primary">Enforcement &amp; Strike Ladder</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            {ENFORCEMENT_LADDER.map((step) => (
              <div key={step.step} className="p-4 rounded-xl bg-subtle border border-border space-y-1">
                <p className="text-xs font-bold text-text-primary">{step.step}</p>
                <p className="text-xs text-muted leading-relaxed">{step.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="w-full max-w-4xl mx-auto px-6 py-5 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <span>© 2026 zoopcard</span>
        <nav className="flex flex-wrap items-center gap-4">
          <Link href="/about" className="hover:text-text-primary transition-colors">
            About
          </Link>
          <Link href="/guide" className="hover:text-text-primary transition-colors">
            How it works
          </Link>
          <Link href="/faq" className="hover:text-text-primary transition-colors">
            FAQ
          </Link>
          <Link href="/guidelines" className="hover:text-text-primary transition-colors">
            Guidelines
          </Link>
          <Link href="/privacy" className="hover:text-text-primary transition-colors">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-text-primary transition-colors">
            Terms
          </Link>
          <CookieSettingsTrigger />
        </nav>
      </footer>
    </div>
  );
}
