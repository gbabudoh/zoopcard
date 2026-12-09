import type { Metadata } from "next";
import "./globals.css";
import CookieConsentBanner from "@/components/legal/CookieConsentBanner";

export const metadata: Metadata = {
  title: "zoopcard — Social, Safer",
  description: "Create zoops. Build your card-rail. Connect with your community on your terms.",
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
