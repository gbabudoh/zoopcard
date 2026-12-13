import type { Metadata } from "next";
import Link from "next/link";
import { Globe, Lock, Users, ArrowRight, MessageSquare, Heart, Clock, CheckCircle2 } from "lucide-react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { CookieSettingsTrigger } from "@/components/legal/CookieConsentBanner";
import GoogleAuthButton from "@/components/auth/GoogleAuthButton";

export const metadata: Metadata = {
  title: "Welcome",
  description:
    "Social, Safer — Conversations on your terms. zoopcard is a social platform built for intentional conversation. You set the rules before you post.",
  alternates: { canonical: "/welcome" },
};

const pillars = [
  {
    icon: Globe,
    badgeClass: "bg-badge-open-bg text-badge-open-text",
    title: "Open",
    desc: "Public conversations where anyone can thoughtfully add a card to your rail. Great for asking questions, brainstorming, and open discussion.",
  },
  {
    icon: Lock,
    badgeClass: "bg-badge-closed-bg text-badge-closed-text",
    title: "Closed",
    desc: "Curated threads where you approve every reply before it appears. Perfect for sharing drafts, sensitive updates, or careful feedback only.",
  },
  {
    icon: Users,
    badgeClass: "bg-badge-circle-bg text-badge-circle-text",
    title: "Circle",
    desc: "Intimate spaces for your followers only. No random drive-by noise, no quote dunks. Just quieter, calmer conversation with the people you choose.",
  },
];

const differentiators = [
  "Decide who can reply before you share",
  "Replies live in neat card rails instead of chaotic nested threads",
  "No outrage-pushing algorithms",
  "1-to-1 private messages are also available",
];

export default function WelcomePage() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-3">
        <Link href="/welcome" className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center">
            <span className="text-white font-bold text-base leading-none">Z</span>
          </div>
          <span className="text-xl font-bold tracking-tight text-text-primary">zoopcard</span>
        </Link>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Link
              href="/login"
              className="px-3.5 py-1.5 rounded-full bg-card border border-border text-xs font-semibold text-text-primary hover:border-text-muted/50 transition-colors"
            >
              Login
            </Link>
            <Link
              href="/register"
              className="px-3.5 py-1.5 rounded-full bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors"
            >
              Register
            </Link>
          </div>
          <ThemeToggle variant="compact" />
        </div>
      </header>

      {/* Split-Screen Gate */}
      <main className="w-full max-w-6xl mx-auto px-6 py-6 lg:py-12 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left: Brand Story */}
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-accent-tint text-accent">
              Social, Safer · Free to join
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-bold tracking-tight text-text-primary leading-[1.1]">
              Conversations on <span className="text-accent">your terms.</span>
            </h1>
            <p className="text-base sm:text-lg text-muted max-w-xl leading-relaxed">
              A <strong className="font-semibold text-text-primary">zoop</strong> is a single,
              intentional post. Choose how people reply before you share. Every zoop opens its own
              clean card rail, so conversations stay organised instead of spiralling into messy
              nested threads.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {pillars.map((p) => (
              <span
                key={p.title}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-card border border-border text-xs font-semibold text-text-primary"
              >
                <span className={`w-5 h-5 rounded-full flex items-center justify-center ${p.badgeClass}`}>
                  <p.icon className="w-3 h-3" />
                </span>
                {p.title}
              </span>
            ))}
          </div>

          <p className="text-xs text-muted">
            No outrage algorithms · Clean card rails · 1-to-1 private messages
          </p>
        </div>

        {/* Right: Auth Gate Card */}
        <div className="lg:col-span-5">
          <div className="bg-card border border-border rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold tracking-tight text-text-primary">
                Enter zoopcard
              </h2>
              <p className="text-sm text-muted">
                Join conversations on your own terms — share your first zoop, explore the feed, and
                build your circles.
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
              By continuing, you agree to our{" "}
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

      {/* Full-Width Band: The Three Ways to Zoop */}
      <section aria-labelledby="ways-heading" className="w-full max-w-6xl mx-auto px-6 pb-10 space-y-4">
        <div className="space-y-1">
          <h2 id="ways-heading" className="text-xl sm:text-2xl font-bold tracking-tight text-text-primary">
            The three ways to zoop
          </h2>
          <p className="text-sm text-muted">
            Pick your conversation rules before you publish — every post, every time.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {pillars.map((p) => (
            <div
              key={p.title}
              className="bg-card border border-border rounded-2xl p-5 space-y-2.5"
            >
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center ${p.badgeClass}`}
              >
                <p.icon className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-text-primary">{p.title}</h3>
              <p className="text-sm text-muted leading-relaxed">{p.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Full-Width Band: What Makes zoopcard Different */}
      <section aria-labelledby="different-heading" className="w-full max-w-6xl mx-auto px-6 pb-12">
        <div className="bg-card border border-border rounded-2xl p-6 sm:p-8 grid lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-2">
            <h2 id="different-heading" className="text-xl font-bold tracking-tight text-text-primary">
              What makes zoopcard different
            </h2>
            <p className="text-sm text-muted leading-relaxed">
              Most social platforms reward outrage, arguments, and endless algorithmic engagement.
              zoopcard puts you in control from the moment you hit post.
            </p>
          </div>
          <ul className="lg:col-span-7 grid sm:grid-cols-2 gap-3">
            {differentiators.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 p-3 rounded-xl bg-subtle border border-border text-sm text-text-primary"
              >
                <CheckCircle2 className="w-4 h-4 text-badge-open-text shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Public Preview: See a Zoop in Action */}
      <section
        aria-labelledby="preview-heading"
        className="w-full max-w-6xl mx-auto px-6 pb-14 space-y-6"
      >
        <div className="space-y-1.5">
          <h2 id="preview-heading" className="text-xl sm:text-2xl font-bold tracking-tight text-text-primary">
            See a zoop in action
          </h2>
          <p className="text-sm text-muted max-w-2xl">
            Every zoop opens its own card rail — one organised rail of replies instead of tangled nested threads.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {/* Example 1 — Open Card */}
          <article className="bg-card border border-border rounded-2xl p-4 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-cta-dark text-cta-dark-text flex items-center justify-center text-xs font-bold shrink-0">
                    M
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-text-primary truncate">Maya Lin</p>
                    <p className="text-[11px] text-muted truncate">@maya_writes</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-badge-open-bg text-badge-open-text shrink-0">
                  <Globe className="w-3 h-3" />
                  Open
                </span>
              </div>
              <p className="text-sm text-text-primary leading-relaxed">
                What is one book that changed how you work, and why?
              </p>
              <div className="pt-2 border-t border-border space-y-2">
                <div className="p-2.5 rounded-xl bg-subtle border border-border text-xs space-y-0.5">
                  <p className="font-semibold text-text-primary">@dev_kofi</p>
                  <p className="text-muted">Deep Work — helped me block uninterrupted morning hours.</p>
                </div>
                <div className="p-2.5 rounded-xl bg-subtle border border-border text-xs space-y-0.5">
                  <p className="font-semibold text-text-primary">@nora_ux</p>
                  <p className="text-muted">The Design of Everyday Things — changed how I spot friction.</p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted pt-1">
              <span>Anyone can add a card</span>
              <span className="inline-flex items-center gap-3">
                <span className="inline-flex items-center gap-1"><MessageSquare className="w-3 h-3" /> 2</span>
                <span className="inline-flex items-center gap-1"><Heart className="w-3 h-3" /> 14</span>
              </span>
            </div>
          </article>

          {/* Example 2 — Closed Card */}
          <article className="bg-card border border-border rounded-2xl p-4 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-cta-dark text-cta-dark-text flex items-center justify-center text-xs font-bold shrink-0">
                    S
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-text-primary truncate">Samira Patel</p>
                    <p className="text-[11px] text-muted truncate">@sam_builds</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-badge-closed-bg text-badge-closed-text shrink-0">
                  <Lock className="w-3 h-3" />
                  Closed
                </span>
              </div>
              <p className="text-sm text-text-primary leading-relaxed">
                Sharing a draft on pricing my first product. Careful feedback only.
              </p>
              <div className="pt-2 border-t border-border space-y-2">
                <div className="p-2.5 rounded-xl bg-subtle border border-border text-xs space-y-0.5">
                  <p className="font-semibold text-text-primary">@tolu_pm</p>
                  <p className="text-muted">Lead with the annual plan anchor — much clearer value.</p>
                </div>
                <div className="p-2.5 rounded-xl bg-badge-closed-bg/40 border border-badge-closed-text/25 text-xs space-y-1">
                  <p className="inline-flex items-center gap-1 font-semibold text-badge-closed-text">
                    <Clock className="w-3 h-3" />
                    Awaiting author approval
                  </p>
                  <p className="text-muted">Only the author sees pending requests until approved.</p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted pt-1">
              <span>Author approves every reply</span>
              <span className="inline-flex items-center gap-3">
                <span className="inline-flex items-center gap-1"><MessageSquare className="w-3 h-3" /> 1</span>
                <span className="inline-flex items-center gap-1"><Heart className="w-3 h-3" /> 9</span>
              </span>
            </div>
          </article>

          {/* Example 3 — Circle */}
          <article className="bg-card border border-border rounded-2xl p-4 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-cta-dark text-cta-dark-text flex items-center justify-center text-xs font-bold shrink-0">
                    A
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-text-primary truncate">Ada Okafor</p>
                    <p className="text-[11px] text-muted truncate">@ada_reads</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-badge-circle-bg text-badge-circle-text shrink-0">
                  <Users className="w-3 h-3" />
                  Circle
                </span>
              </div>
              <p className="text-sm text-text-primary leading-relaxed">
                A quiet note for my followers — what are you reading this week?
              </p>
              <div className="pt-2 border-t border-border space-y-2">
                <div className="p-2.5 rounded-xl bg-subtle border border-border text-xs space-y-0.5">
                  <p className="font-semibold text-text-primary">@chidi_m</p>
                  <p className="text-muted">Re-reading Things Fall Apart — still hits just as hard.</p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted pt-1">
              <span>Followers only</span>
              <span className="inline-flex items-center gap-3">
                <span className="inline-flex items-center gap-1"><MessageSquare className="w-3 h-3" /> 1</span>
                <span className="inline-flex items-center gap-1"><Heart className="w-3 h-3" /> 6</span>
              </span>
            </div>
          </article>
        </div>

        <p className="text-xs text-muted">
          Choose <strong className="text-text-primary">Open</strong>,{" "}
          <strong className="text-text-primary">Closed</strong>, or{" "}
          <strong className="text-text-primary">Circle</strong> before you post — or chat 1-to-1 in{" "}
          <strong className="text-text-primary">Messages</strong>. You set the rules for every reply.
        </p>
      </section>

      {/* Editorial Footer */}
      <footer className="mt-auto w-full border-t border-border">
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-2">
            <span>© 2026 zoopcard</span>
            <span aria-hidden="true">·</span>
            <span>Free to join · Conversations on your terms · No outrage algorithms.</span>
            <span aria-hidden="true">·</span>
            <a
              href="mailto:support@zoopcard.com"
              className="hover:text-text-primary underline transition-colors"
            >
              support@zoopcard.com
            </a>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5">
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
        </div>
      </footer>
    </div>
  );
}
