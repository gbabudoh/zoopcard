import type { Metadata, Viewport } from "next";
import "./globals.css";
import CookieConsentBanner from "@/components/legal/CookieConsentBanner";
import MicrosoftClarity from "@/components/analytics/MicrosoftClarity";
import GoogleAnalytics from "@/components/analytics/GoogleAnalytics";
import GoogleTagManager from "@/components/analytics/GoogleTagManager";
import PwaRegister from "@/components/pwa/PwaRegister";
import PwaZoomPrevention from "@/components/pwa/PwaZoomPrevention";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXTAUTH_URL ||
  "https://zoopcard.com"
).replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: "/",
  },
  title: {
    default: "zoopcard — Social, Safer. Conversations on your terms.",
    template: "%s — zoopcard",
  },
  description:
    "zoopcard is a social platform for intentional conversation. Pick Open, Closed, or Circle before posting — replies stay in clean card rails.",
  keywords: [
    "zoopcard",
    "social media",
    "safer social network",
    "card-rail",
    "microblogging",
    "community conversations",
    "direct messages",
  ],
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "zoopcard",
    title: "zoopcard — Social, Safer. Conversations on your terms.",
    description:
      "zoopcard is a social platform for intentional conversation. Pick Open, Closed, or Circle before posting — replies stay in clean card rails.",
    images: [
      {
        url: "/icon-512.png",
        width: 512,
        height: 512,
        alt: "zoopcard",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "zoopcard — Social, Safer. Conversations on your terms.",
    description:
      "zoopcard is a social platform for intentional conversation. Pick Open, Closed, or Circle before posting — replies stay in clean card rails.",
    images: ["/icon-512.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "zoopcard",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF8F5" },
    { media: "(prefers-color-scheme: dark)", color: "#141210" },
  ],
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('zoopcard-theme');
    if (t === 'light' || t === 'dark') {
      document.documentElement.classList.add(t);
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <meta
          name="google-site-verification"
          content="tGaphRYwbxWExRmyIqHZrx0Y5pxWwNG9zCSanInSKPw"
        />
        {process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION && (
          <meta
            name="msvalidate.01"
            content={process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION}
          />
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  name: "zoopcard",
                  url: SITE_URL,
                  logo: `${SITE_URL}/icon-512.png`,
                  description:
                    "zoopcard is a social platform built for intentional conversation. You set the rules before you post — Open, Closed, or Circle — and replies stay in clean card rails. No outrage algorithms.",
                },
                {
                  "@type": "WebSite",
                  name: "zoopcard",
                  url: SITE_URL,
                  potentialAction: {
                    "@type": "SearchAction",
                    target: `${SITE_URL}/search?q={search_term_string}`,
                    "query-input": "required name=search_term_string",
                  },
                },
                {
                  "@type": "SoftwareApplication",
                  name: "zoopcard",
                  applicationCategory: "SocialNetworkingApplication",
                  operatingSystem: "Web, iOS, Android",
                  url: SITE_URL,
                  description:
                    "zoopcard is a social platform built for intentional conversation. You set the rules before you post — Open, Closed, or Circle — and replies stay in clean card rails. No outrage algorithms.",
                  offers: {
                    "@type": "Offer",
                    price: "0",
                    priceCurrency: "USD",
                  },
                },
              ],
            }),
          }}
        />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <CookieConsentBanner />
        <MicrosoftClarity />
        <GoogleAnalytics />
        <GoogleTagManager />
        <PwaRegister />
        <PwaZoomPrevention />
      </body>
    </html>
  );
}
