import type { Metadata } from "next";
import Link from "next/link";
import { Globe, Lock, Users, ArrowRight } from "lucide-react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { CookieSettingsTrigger } from "@/components/legal/CookieConsentBanner";
import GoogleAuthButton from "@/components/auth/GoogleAuthButton";

export const metadata: Metadata = {
  title: "Welcome",
  description: "Conversations on your terms. Join zoopcard to build your card-rail.",
  alternates: { canonical: "/welcome" },
};

const pillars = [
  {
    icon: Globe,
    badgeClass: "bg-badge-open-bg text-badge-open-text",
    title: "Open Cards",
    desc: "Public conversations where anyone can add a thoughtful card to the rail.",
  },
  {
    icon: Lock,
    badgeClass: "bg-badge-closed-bg text-badge-closed-text",
    title: "Closed Cards",
    desc: "Curated threads where you approve every reply before it joins your rail.",
  },
  {
    icon: Users,
    badgeClass: "bg-badge-circle-bg text-badge-circle-text",
    title: "Circles",
    desc: "Intimate spaces for your followers — zero drive-by noise or quote-dunks.",
  },
];

export default function WelcomePage() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <Link href="/welcome" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center">
            <span className="text-white font-bold text-base leading-none">Z</span>
          </div>
          <span className="text-xl font-bold tracking-tight text-text-primary">zoopcard</span>
        </Link>
        <ThemeToggle variant="compact" />
      </header>

      {/* Split-Screen Gate */}
      <main className="w-full max-w-6xl mx-auto px-6 py-6 lg:pt-10 lg:pb-12 grid lg:grid-cols-12 gap-12 items-start">
        {/* Left: Brand Story & Pillars */}
        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-accent-tint text-accent">
              Social, Safer
            </span>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-text-primary leading-[1.12]">
              Conversations on <span className="text-accent">your terms.</span>
            </h1>
            <p className="text-base sm:text-lg text-muted max-w-xl leading-relaxed">
              No outrage algorithms. No quote-dunk chaos. Share zoops, organize replies in
              structured card-rails, and choose who gets to join every thread.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            {pillars.map((p) => (
              <div
                key={p.title}
                className="bg-card border border-border rounded-2xl p-4 space-y-2"
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center ${p.badgeClass}`}
                >
                  <p.icon className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-text-primary">{p.title}</h2>
                <p className="text-xs text-muted leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Auth Gate Card */}
        <div className="lg:col-span-5">
          <div className="bg-card border border-border rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold tracking-tight text-text-primary">
                Enter zoopcard
              </h2>
              <p className="text-sm text-muted">
                Sign in or create an account to access the feed, card-rails, and your circles.
              </p>
            </div>

            <div className="space-y-3">
              <GoogleAuthButton />

              <div className="relative py-1 flex items-center">
                <div className="flex-1 border-t border-border" />
                <span className="px-3 text-xs text-text-muted">or</span>
                <div className="flex-1 border-t border-border" />
              </div>

              <Link
                href="/register"
                className="w-full py-3 px-5 rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <span>Create account</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href="/login"
                className="w-full py-3 px-5 rounded-full bg-cta-dark hover:bg-cta-dark-hover text-cta-dark-text text-sm font-semibold transition-colors flex items-center justify-center"
              >
                Sign in with email
              </Link>
            </div>

            <p className="text-[11px] text-muted text-center leading-relaxed">
              By continuing, you agree to zoopcard&apos;s{" "}
              <Link href="/guidelines" className="underline hover:text-text-primary">
                Community Guidelines
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="underline hover:text-text-primary">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>
      </main>

      {/* Editorial Footer */}
      <footer className="mt-auto w-full border-t border-border">
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-muted">
          <div className="flex items-center gap-2">
            <span>© 2026 zoopcard</span>
            <span aria-hidden="true">·</span>
            <span>Social, Safer — no outrage algorithms.</span>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5">
            <Link href="/about" className="hover:text-text-primary transition-colors">
              About
            </Link>
            <Link href="/guide" className="hover:text-text-primary transition-colors">
              Guide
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
        </div>
      </footer>
    </div>
  );
}
