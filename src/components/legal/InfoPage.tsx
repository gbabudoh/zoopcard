import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { CookieSettingsTrigger } from "@/components/legal/CookieConsentBanner";

export type InfoSlug = "about" | "guidelines" | "privacy" | "terms";

const CONTENT: Record<
  InfoSlug,
  {
    eyebrow: string;
    title: string;
    updated: string;
    sections: { heading: string; body: string }[];
  }
> = {
  about: {
    eyebrow: "About zoopcard",
    title: "Social conversations on your terms",
    updated: "Updated December 2026",
    sections: [
      {
        heading: "What is a Zoop?",
        body: "Zoop (noun / verb) — A single, intentional post shared on your own terms, wrapped in your choice of Open, Circle, or Closed reply control. To Zoop is to start a conversation where you set the rules for every reply.",
      },
      {
        heading: "Why we built zoopcard",
        body: "Traditional social feeds reward outrage, quote-dunking, and drive-by noise. zoopcard replaces chaotic reply threads with structured card-rails and consent-first card types: Open, Closed, Circle, and Direct.",
      },
      {
        heading: "Card-rails, not reply wars",
        body: "Every zoop opens a dedicated card-rail where thoughtful responses stay organized. Authors choose whether a rail is open to everyone, limited to followers in a Circle, or curated through Closed Card approvals.",
      },
      {
        heading: "Calm by design",
        body: "No ad clutter, no black-box rage ranking, and warm editorial typography designed for reading and real connection.",
      },
      {
        heading: "Free to use & support",
        body: "zoopcard is free to join and use. For help, safety questions, or feedback, contact us at support@zoopcard.com.",
      },
    ],
  },
  guidelines: {
    eyebrow: "Community Guidelines",
    title: "Keeping spaces safe and human",
    updated: "Updated December 2026",
    sections: [
      {
        heading: "Respect card boundaries",
        body: "When an author marks a zoop as Closed or Circle, honor that boundary. Do not attempt to bypass approval queues or harass authors who decline a card request.",
      },
      {
        heading: "No harassment or dogpiling",
        body: "Targeted abuse, doxxing, hate speech, and coordinated brigading are not tolerated on zoopcard.",
      },
      {
        heading: "Authentic participation",
        body: "Automated spam, impersonation, and deceptive engagement manipulation violate our guidelines and may result in account suspension.",
      },
      {
        heading: "Copyright rules for images, videos, and video links",
        body: "Only upload images or direct videos (.mp4, .webm, .mov) that you created, own, or have permission to share, and only embed authorized public video links (such as YouTube or Vimeo). Do not strip creator watermarks or share pirated streams.",
      },
    ],
  },
  privacy: {
    eyebrow: "Privacy Policy",
    title: "Your data belongs to you",
    updated: "Updated December 2026",
    sections: [
      {
        heading: "What we collect",
        body: "We store only the account details you provide (display name, username, email, and encrypted password hash) along with the zoop, cards, likes, and bookmarks you choose to create.",
      },
      {
        heading: "Private by default where it counts",
        body: "Your bookmarks are strictly private to your account, and Closed Card approval requests are visible only to you and the thread author.",
      },
      {
        heading: "No third-party ad tracking",
        body: "zoopcard does not sell your personal data or run invasive cross-site behavioral advertising trackers.",
      },
      {
        heading: "Privacy questions",
        body: "To request data assistance or ask privacy questions, email support@zoopcard.com.",
      },
    ],
  },
  terms: {
    eyebrow: "Terms of Service",
    title: "Simple, fair terms",
    updated: "Updated December 2026",
    sections: [
      {
        heading: "Your content",
        body: "You retain full ownership of the zoop, cards, and media you post on zoopcard. You grant us only the limited license needed to host and display your content as you direct.",
      },
      {
        heading: "Copyright, DMCA & media attribution",
        body: "By uploading an image, uploading a direct video, or attaching a video link, you represent that you own the copyright or hold a valid license/permission. Infringing media or unauthorized video links may be reported under Copyright & IP Infringement and removed.",
      },
      {
        heading: "Account responsibility",
        body: "Keep your credentials secure and follow our Community Guidelines. You may deactivate or delete your account at any time from Settings.",
      },
      {
        heading: "Service availability & pricing",
        body: "zoopcard is currently free to join and use. We work to keep the platform fast, reliable, and safe, and may update features or these terms as the platform evolves. Contact support@zoopcard.com for assistance.",
      },
    ],
  },
};

export default function InfoPage({ slug }: { slug: InfoSlug }) {
  const page = CONTENT[slug];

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
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-accent-tint text-accent">
            {page.eyebrow}
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">{page.title}</h1>
          <p className="text-xs text-muted">{page.updated}</p>
        </div>

        <div className="space-y-4">
          {page.sections.map((section) => (
            <section
              key={section.heading}
              className="bg-card border border-border rounded-2xl p-5 space-y-1.5"
            >
              <h2 className="text-base font-bold text-text-primary">{section.heading}</h2>
              <p className="text-sm text-text-secondary leading-relaxed">{section.body}</p>
            </section>
          ))}
        </div>
      </main>

      <footer className="w-full max-w-3xl mx-auto px-6 py-5 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <span>© 2026 zoopcard</span>
        <nav className="flex items-center gap-4">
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
      </footer>
    </div>
  );
}
