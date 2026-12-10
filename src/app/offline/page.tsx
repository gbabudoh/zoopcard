import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Offline",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center p-6 text-center">
      <div className="w-14 h-14 rounded-2xl bg-accent flex items-center justify-center mb-5 shadow-sm">
        <span className="text-white font-bold text-2xl leading-none">Z</span>
      </div>
      <h1 className="text-xl font-bold text-text-primary mb-2">
        You&apos;re offline
      </h1>
      <p className="text-sm text-text-secondary max-w-sm mb-6">
        zoopcard needs an internet connection to load new Zoops and messages. Check your connection and try again.
      </p>
      <Link
        href="/"
        className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-accent text-white text-sm font-semibold hover:bg-accent-hover transition-colors"
      >
        Try again
      </Link>
    </div>
  );
}
