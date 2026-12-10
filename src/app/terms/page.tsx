import type { Metadata } from "next";
import InfoPage from "@/components/legal/InfoPage";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Read the zoopcard Terms of Service covering account rules, Card-Rails, and community safety.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return <InfoPage slug="terms" />;
}
