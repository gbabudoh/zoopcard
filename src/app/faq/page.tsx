import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, HelpCircle } from "lucide-react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { CookieSettingsTrigger } from "@/components/legal/CookieConsentBanner";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "Frequently asked questions about zoopcard: zoops, Open, Closed and Circle, card rails, privacy, and private messages.",
  alternates: { canonical: "/faq" },
};

const faqs: { q: string; a: string }[] = [
  {
    q: "What is a zoop?",
    a: "A zoop is your post. Before you publish it, you pick your conversation setting: Open, Closed, or Circle. Every zoop has its own dedicated card rail for replies.",
  },
  {
    q: "What's the difference between Open, Closed, and Circle?",
    a: "Open — anyone can add their card to your conversation publicly. Closed — you review and approve every reply before it appears on your rail. Circle — only your followers can join in.",
  },
  {
    q: "What is a card rail?",
    a: "Instead of tangled, nested replies, all responses to your zoop sit neatly in their own organised rail. Conversations stay easy to follow.",
  },
  {
    q: "Does zoopcard use an outrage algorithm?",
    a: "No. We don't push divisive or high-conflict content to drive engagement.",
  },
  {
    q: "Who can see my zoops?",
    a: "This depends entirely on the setting you choose when you post. Open zoops are public, while Circle zoops are only visible to your followers.",
  },
  {
    q: "Can I message people privately?",
    a: "Absolutely! 1-to-1 messages are available alongside your zoops. You can choose who is allowed to message you, and unfamiliar senders land in Message Requests until you accept.",
  },
];

export default function FaqPage() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <header className="w-full max-w-3xl mx-auto px-6 py-5 flex items-center justify-between border-b border-border">
        <Link
          href="/welcome"
          className="inline-flex items-center gap-2 text-sm font-medium text-text-primary hover:text-accent transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to zoopcard</span>
        </Link>
        <ThemeToggle variant="compact" />
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-6 py-10 space-y-8">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-accent-tint text-accent">
            <HelpCircle className="w-3.5 h-3.5" />
            FAQ
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">
            Frequently asked questions
          </h1>
          <p className="text-sm text-muted">Conversations on your terms — here&apos;s how it works.</p>
        </div>

        <div className="space-y-4">
          {faqs.map((item) => (
            <section
              key={item.q}
              className="bg-card border border-border rounded-2xl p-5 space-y-1.5"
            >
              <h2 className="text-base font-bold text-text-primary">{item.q}</h2>
              <p className="text-sm text-text-secondary leading-relaxed">{item.a}</p>
            </section>
          ))}
        </div>

        <p className="text-sm text-muted">
          Still stuck? Email{" "}
          <a href="mailto:support@zoopcard.com" className="text-accent underline">
            support@zoopcard.com
          </a>
          .
        </p>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: faqs.map((item) => ({
                "@type": "Question",
                name: item.q,
                acceptedAnswer: { "@type": "Answer", text: item.a },
              })),
            }),
          }}
        />
      </main>

      <footer className="w-full max-w-3xl mx-auto px-6 py-5 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <span>© 2026 zoopcard</span>
        <nav className="flex flex-wrap items-center gap-4">
          <Link href="/about" className="hover:text-text-primary transition-colors">
            About
          </Link>
          <Link href="/guide" className="hover:text-text-primary transition-colors">
            How it works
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
