import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { CookieSettingsTrigger } from "@/components/legal/CookieConsentBanner";

export type InfoSlug = "about" | "guidelines" | "privacy" | "terms";

type InfoSection = { heading: string; body?: string; paragraphs?: string[]; bullets?: string[] };

const CONTENT: Record<
  InfoSlug,
  {
    eyebrow: string;
    title: string;
    updated: string;
    sections: InfoSection[];
  }
> = {
  about: {
    eyebrow: "About zoopcard",
    title: "Why zoopcard",
    updated: "Updated December 2026",
    sections: [
      {
        heading: "Social media was meant to connect people",
        paragraphs: [
          "But somewhere along the way, many platforms began rewarding outrage, arguments, and endless, chaotic engagement. Threads twist into messy nested replies, unwanted comments derail thoughtful conversations, and creators often feel powerless over what happens after they hit “post.”",
          "We wanted something different.",
        ],
      },
      {
        heading: "The poster is back in full control",
        body: "zoopcard was built to put the poster back in full control. Before you share anything — before you even publish — you decide the rules for your conversation. Open, Closed, or Circle. Every post, every single time.",
      },
      {
        heading: "Clean card rails, not reply wars",
        body: "Instead of tangled reply wars, conversations unfold along clean card rails. You get to foster thoughtful public discussion, carefully curate sensitive feedback, or share quiet updates only with your followers. There is no algorithm designed to amplify outrage, no surprise quote dunks, and no drive-by noise you never asked for.",
      },
      {
        heading: "This is social media on your terms",
        body: "zoopcard is free to join. For help, safety questions, or feedback, contact us at support@zoopcard.com.",
      },
    ],
  },
  guidelines: {
    eyebrow: "Community Guidelines",
    title: "Intentional, thoughtful conversation",
    updated: "Updated December 2026",
    sections: [
      {
        heading: "Our core principle",
        body: "zoopcard is built for intentional, thoughtful conversation. Everyone gets to set the rules for their own zoops, and we all respect those boundaries.",
      },
      {
        heading: "What we encourage",
        bullets: [
          "Share ideas, questions, stories, and feedback thoughtfully",
          "Listen carefully when joining someone else’s conversation",
          "Respect the poster’s chosen mode — if a zoop is Closed or Circle, honour those limits",
          "Give constructive, kind feedback",
          "Celebrate other people’s work and thoughts",
        ],
      },
      {
        heading: "What is not welcome",
        bullets: [
          "Harassment, personal attacks, insults, or bullying",
          "Hate speech, discrimination, or exclusion of any kind",
          "Spam, or self-promotion dumped into unrelated conversations",
          "Deliberate derailing of thoughtful threads",
          "Posting or sharing other people’s private information",
          "Attempting to bypass Closed or Circle conversation rules",
          "Violent, graphic, or sexually explicit content",
          "Impersonation, automated spam, or deceptive engagement manipulation",
        ],
      },
      {
        heading: "How boundaries work",
        body: "Every poster chooses Open, Closed, or Circle for their zoop. Even if something is publicly visible, the creator still gets to curate their own space. If a conversation feels unwelcoming, you can always step away, mute, or block — or report content that breaks these guidelines.",
      },
      {
        heading: "Platform moderation",
        body: "While individual posters control replies to their own zoops, our team will step in to remove content that breaks these community-wide rules, even within Closed or Circle spaces, to keep the whole platform safe.",
      },
      {
        heading: "Copyright rules for images, videos, and video links",
        body: "Only upload images or direct videos (.mp4, .webm, .mov) that you created, own, or have permission to share, and only embed authorised public video links (such as YouTube or Vimeo). Do not strip creator watermarks or share pirated streams.",
      },
      {
        heading: "A final note",
        body: "The goal isn’t for everyone to agree. It’s for everyone to be able to share thoughtfully without being subjected to unnecessary chaos.",
      },
    ],
  },
  privacy: {
    eyebrow: "Privacy Policy",
    title: "Your data, your terms",
    updated: "Updated December 2026",
    sections: [
      {
        heading: "The basics",
        body: "We only collect the information you choose to give us when you create your account and share zoops. We respect that you should have control over both what you post and who can interact with it.",
      },
      {
        heading: "What you share",
        bullets: [
          "Open zoops: visible publicly, just as you would expect",
          "Closed zoops: visible, but every reply must be approved by you before appearing",
          "Circle zoops: only your followers can see and reply",
          "Private messages: only visible to the people in that conversation",
        ],
      },
      {
        heading: "How we use your data",
        body: "We use your information to run zoopcard, show you the zoops you follow, manage your circles, and keep the platform safe. We do not use algorithms designed to prioritise outrage, and we will never sell your personal data to third parties.",
      },
      {
        heading: "Your controls",
        body: "You can archive or delete your zoops, update your profile, and deactivate or delete your account at any time from Settings. You can also mute or block other users whenever you need to.",
      },
      {
        heading: "Safety",
        body: "While you control replies to your own zoops, our team may review content if it is reported for breaking our Community Guidelines, regardless of whether it was posted in an Open, Closed, or Circle space, to protect everyone on the platform.",
      },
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

export function InfoSectionList({ slug }: { slug: InfoSlug }) {
  const page = CONTENT[slug];
  return (
    <div className="space-y-4">
      {page.sections.map((section) => (
        <section
          key={section.heading}
          className="bg-card border border-border rounded-2xl p-5 space-y-1.5"
        >
          <h2 className="text-base font-bold text-text-primary">{section.heading}</h2>
          {section.paragraphs?.map((para) => (
            <p key={para} className="text-sm text-text-secondary leading-relaxed">
              {para}
            </p>
          ))}
          {section.body && (
            <p className="text-sm text-text-secondary leading-relaxed">{section.body}</p>
          )}
          {section.bullets && (
            <ul className="list-disc pl-5 space-y-1 text-sm text-text-secondary leading-relaxed">
              {section.bullets.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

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

        <InfoSectionList slug={slug} />
      </main>

      <footer className="w-full max-w-3xl mx-auto px-6 py-5 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <span>© 2026 zoopcard</span>
        <nav className="flex items-center gap-4">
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
