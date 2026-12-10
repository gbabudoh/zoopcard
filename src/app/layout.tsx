import type { Metadata, Viewport } from "next";
import "./globals.css";
import CookieConsentBanner from "@/components/legal/CookieConsentBanner";

export const metadata: Metadata = {
  title: "zoopcard — Social, Safer",
  description: "Create zoops. Build your card-rail. Connect with your community on your terms.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "zoopcard",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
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
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <CookieConsentBanner />
      </body>
    </html>
  );
}
