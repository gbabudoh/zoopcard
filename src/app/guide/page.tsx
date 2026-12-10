import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Globe,
  Lock,
  Users,
  MessageSquare,
  Heart,
  Repeat2,
  Bookmark,
  Compass,
  Search,
  Bell,
  Sliders,
  ShieldCheck,
} from "lucide-react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { CookieSettingsTrigger } from "@/components/legal/CookieConsentBanner";

export const metadata: Metadata = {
  title: "User Guide",
  description:
    "Learn how to use zoopcard: Open, Closed, and Circle cards, card-rails, feeds, and privacy controls.",
  alternates: { canonical: "/guide" },
};

const quickLinks = [
  { href: "#getting-started", label: "Getting Started" },
  { href: "#card-types", label: "Card Types" },
  { href: "#card-rails", label: "Card-Rails" },
  { href: "#discover", label: "Explore & Search" },
  { href: "#privacy", label: "Profile & Privacy" },
];

export default function UserGuidePage() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-card/85 backdrop-blur-md border-b border-border">
        <div className="w-full max-w-4xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-text-primary hover:text-accent transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to zoopcard</span>
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle variant="compact" />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-10 space-y-10">
        {/* Hero */}
        <section className="space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-accent-tint text-accent">
            <BookOpen className="w-3.5 h-3.5" />
            Complete User Guide
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-text-primary">
            How to use zoopcard
          </h1>
          <p className="text-base text-text-secondary max-w-2xl leading-relaxed">
            zoopcard is built for calm, intentional conversations. Instead of chaotic reply wars
            and outrage algorithms, you control who can reply to every post using Card Types and
            structured Card-Rails.
          </p>

          {/* Quick Jump Pills */}
          <nav aria-label="Guide sections" className="flex flex-wrap gap-2 pt-2">
            {quickLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-3.5 py-1.5 rounded-full bg-subtle border border-border text-xs font-semibold text-text-primary hover:border-text-muted/50 hover:bg-accent-tint hover:text-accent transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </section>

        {/* What is a Zoop? */}
        <section className="bg-accent-tint/60 border border-accent/20 rounded-2xl p-6 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-accent">
            The Zoopcard Dictionary
          </p>
          <p className="text-sm sm:text-base text-text-primary leading-relaxed">
            <strong className="font-bold">Zoop</strong>{" "}
            <span className="text-text-secondary italic">(noun / verb)</span> — A single,
            intentional post shared on your own terms, wrapped in your choice of Open, Circle, or
            Closed reply control. To <em className="font-medium not-italic">Zoop</em> is to start
            a conversation where you set the rules for every reply.
          </p>
        </section>

        {/* 1. Getting Started */}
        <section id="getting-started" className="bg-card border border-border rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-accent" />
            <h2 className="text-lg font-bold text-text-primary">1. Getting Started &amp; Sign-In</h2>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-subtle border border-border rounded-xl p-4 space-y-1.5">
              <p className="text-xs font-bold text-accent uppercase tracking-wider">Step 1</p>
              <h3 className="text-sm font-bold text-text-primary">Create an account</h3>
              <p className="text-xs text-muted leading-relaxed">
                Sign up with your email and password on <strong className="text-text-primary">/register</strong>, or tap{" "}
                <strong className="text-text-primary">Continue with Google</strong> for one-tap onboarding.
              </p>
            </div>

            <div className="bg-subtle border border-border rounded-xl p-4 space-y-1.5">
              <p className="text-xs font-bold text-accent uppercase tracking-wider">Step 2</p>
              <h3 className="text-sm font-bold text-text-primary">Confirm your email</h3>
              <p className="text-xs text-muted leading-relaxed">
                Email signups receive a 24-hour verification link. Click{" "}
                <strong className="text-text-primary">Verify Email Address</strong> in your inbox to activate your account.
              </p>
            </div>

            <div className="bg-subtle border border-border rounded-xl p-4 space-y-1.5">
              <p className="text-xs font-bold text-accent uppercase tracking-wider">Step 3</p>
              <h3 className="text-sm font-bold text-text-primary">6-digit login code</h3>
              <p className="text-xs text-muted leading-relaxed">
                When signing in with email and password, enter the 6-digit security code sent to your registered email.
              </p>
            </div>
          </div>
        </section>

        {/* 2. Card Types */}
        <section id="card-types" className="bg-card border border-border rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-text-primary">2. Choosing a Card Type</h2>
            <p className="text-sm text-muted mt-1">
              Every zoop lets you pick who is allowed to reply in its card-rail before you post.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-subtle border border-border space-y-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-badge-open-bg text-badge-open-text">
                <Globe className="w-3 h-3" />
                Open Card
              </span>
              <p className="text-xs text-text-secondary leading-relaxed">
                Public conversation. Anyone on zoopcard can read and add a card to your rail. Great
                for announcements, open questions, and community threads.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-subtle border border-border space-y-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-badge-closed-bg text-badge-closed-text">
                <Lock className="w-3 h-3" />
                Closed Card
              </span>
              <p className="text-xs text-text-secondary leading-relaxed">
                Curated discussion. When someone wants to reply, their request goes to your{" "}
                <strong className="text-text-primary">Notifications → Card Requests</strong> tab so you can{" "}
                <strong className="text-text-primary">Approve</strong> or <strong className="text-text-primary">Decline</strong> them first.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-subtle border border-border space-y-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-badge-circle-bg text-badge-circle-text">
                <Users className="w-3 h-3" />
                Circle Card
              </span>
              <p className="text-xs text-text-secondary leading-relaxed">
                Followers-only thread. Only people who follow you can add cards to the rail—ideal
                for close community check-ins without drive-by noise.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-subtle border border-border space-y-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-badge-direct-bg text-badge-direct-text">
                <Lock className="w-3 h-3" />
                Direct Card
              </span>
              <p className="text-xs text-text-secondary leading-relaxed">
                Focused 1-on-1 conversation thread between the zoop author and a specific participant.
              </p>
            </div>
          </div>
        </section>

        {/* 3. Card-Rails & Interactions */}
        <section id="card-rails" className="bg-card border border-border rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-text-primary">3. Using Card-Rails &amp; Actions</h2>
            <p className="text-sm text-muted mt-1">
              Every post has a structured action bar and an expandable card-rail right underneath.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-subtle border border-border">
              <MessageSquare className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-text-primary">Open the Card-Rail</p>
                <p className="text-muted mt-0.5 leading-relaxed">
                  Click the reply icon or the <strong className="text-text-primary">cards in the rail — tap to view</strong> bar to read replies and add your own card.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-subtle border border-border">
              <Repeat2 className="w-4 h-4 text-badge-open-text shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-text-primary">Re-zoop</p>
                <p className="text-muted mt-0.5 leading-relaxed">
                  Share thoughtful zoops cleanly without quote-dunk hostility.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-subtle border border-border">
              <Heart className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-text-primary">Like</p>
                <p className="text-muted mt-0.5 leading-relaxed">
                  Show appreciation and help surface great posts in the <strong className="text-text-primary">Trending</strong> feed.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-subtle border border-border">
              <Bookmark className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-text-primary">Private Bookmarks</p>
                <p className="text-muted mt-0.5 leading-relaxed">
                  Save any zoop to <strong className="text-text-primary">Bookmarks</strong>. Your saved list is strictly private to your account.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Explore, Search & Feeds */}
        <section id="discover" className="bg-card border border-border rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-text-primary">4. Feeds, Explore &amp; Search</h2>
          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <div className="p-4 rounded-xl bg-subtle border border-border space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-text-primary">
                <Compass className="w-4 h-4 text-accent" />
                Home Tabs
              </div>
              <p className="text-muted leading-relaxed">
                Switch between <strong className="text-text-primary">For You</strong> (latest),{" "}
                <strong className="text-text-primary">Following</strong> (people you follow), and{" "}
                <strong className="text-text-primary">Trending</strong> (most active rails).
              </p>
            </div>

            <div className="p-4 rounded-xl bg-subtle border border-border space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-text-primary">
                <Search className="w-4 h-4 text-accent" />
                Explore &amp; Search
              </div>
              <p className="text-muted leading-relaxed">
                Include <strong className="text-text-primary">#hashtags</strong> in your zoops to surface topics in{" "}
                <strong className="text-text-primary">Explore</strong>, or search people and posts from the top search bar.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-subtle border border-border space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-text-primary">
                <Bell className="w-4 h-4 text-accent" />
                Notifications
              </div>
              <p className="text-muted leading-relaxed">
                Track likes, follows, mentions, and approve or decline incoming Closed Card requests in one place.
              </p>
            </div>
          </div>
        </section>

        {/* 5. Profile, Theme & Privacy */}
        <section id="privacy" className="bg-card border border-border rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-accent" />
            <h2 className="text-lg font-bold text-text-primary">5. Profile, Theme &amp; Privacy</h2>
          </div>
          <ul className="space-y-2 text-sm text-text-secondary list-disc pl-5 leading-relaxed">
            <li>
              <strong className="text-text-primary">Edit Profile</strong>: Update your display name and bio anytime from <strong className="text-text-primary">Profile</strong>.
            </li>
            <li>
              <strong className="text-text-primary">Light / Dark / Auto</strong>: Switch between Warm Alabaster (Light) and Warm Charcoal (Dark) from the sidebar, mobile header, or <strong className="text-text-primary">Settings → Appearance</strong>.
            </li>
            <li>
              <strong className="text-text-primary">Privacy &amp; Card Defaults</strong>: Set your default card type and manage notification or cookie preferences in <strong className="text-text-primary">Settings</strong> or via <strong className="text-text-primary">Cookie settings</strong> below.
            </li>
          </ul>
        </section>

        {/* Frequently Asked Questions (Capsule Content + FAQPage Schema) */}
        <section id="faq" className="bg-card border border-border rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-text-primary">Frequently Asked Questions</h2>
          <div className="space-y-4">
            <div className="bg-subtle border border-border rounded-xl p-4 space-y-1">
              <h3 className="text-sm font-bold text-text-primary">What is a Zoop?</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                A Zoop (noun / verb) is a single, intentional post shared on your own terms, wrapped in your choice of Open, Circle, or Closed reply control. To Zoop is to start a conversation where you set the rules for every reply.
              </p>
            </div>
            <div className="bg-subtle border border-border rounded-xl p-4 space-y-1">
              <h3 className="text-sm font-bold text-text-primary">What is zoopcard?</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                zoopcard is a calmer, safer social conversation platform where authors choose who can reply to every post using Open Cards, Circle Cards, and Closed Cards instead of chaotic reply wars.
              </p>
            </div>
            <div className="bg-subtle border border-border rounded-xl p-4 space-y-1">
              <h3 className="text-sm font-bold text-text-primary">How do Open, Circle, and Closed Cards work on zoopcard?</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Open Cards allow anyone on zoopcard to reply, Circle Cards restrict replies to followers, and Closed Cards hold replies in a moderation queue until the author approves them.
              </p>
            </div>
            <div className="bg-subtle border border-border rounded-xl p-4 space-y-1">
              <h3 className="text-sm font-bold text-text-primary">How does zoopcard protect Direct Messages from spam?</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                zoopcard lets users restrict Direct Messages to Mutuals, People you follow, or Everyone, routing unfamiliar senders into a Message Requests folder with a one-message limit until accepted.
              </p>
            </div>
          </div>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "FAQPage",
                mainEntity: [
                  {
                    "@type": "Question",
                    name: "What is a Zoop?",
                    acceptedAnswer: {
                      "@type": "Answer",
                      text: "A Zoop (noun / verb) is a single, intentional post shared on your own terms, wrapped in your choice of Open, Circle, or Closed reply control. To Zoop is to start a conversation where you set the rules for every reply.",
                    },
                  },
                  {
                    "@type": "Question",
                    name: "What is zoopcard?",
                    acceptedAnswer: {
                      "@type": "Answer",
                      text: "zoopcard is a calmer, safer social conversation platform where authors choose who can reply to every post using Open Cards, Circle Cards, and Closed Cards instead of chaotic reply wars.",
                    },
                  },
                  {
                    "@type": "Question",
                    name: "How do Open, Circle, and Closed Cards work on zoopcard?",
                    acceptedAnswer: {
                      "@type": "Answer",
                      text: "Open Cards allow anyone on zoopcard to reply, Circle Cards restrict replies to followers, and Closed Cards hold replies in a moderation queue until the author approves them.",
                    },
                  },
                  {
                    "@type": "Question",
                    name: "How does zoopcard protect Direct Messages from spam?",
                    acceptedAnswer: {
                      "@type": "Answer",
                      text: "zoopcard lets users restrict Direct Messages to Mutuals, People you follow, or Everyone, routing unfamiliar senders into a Message Requests folder with a one-message limit until accepted.",
                    },
                  },
                ],
              }),
            }}
          />
        </section>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-4xl mx-auto px-6 py-5 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <span>© 2026 zoopcard</span>
        <nav className="flex flex-wrap items-center gap-4">
          <Link href="/about" className="hover:text-text-primary transition-colors">
            About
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
