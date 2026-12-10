import type { Metadata } from "next";
import InfoPage from "@/components/legal/InfoPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Read the zoopcard Privacy Policy: how we handle account data, direct messages, and GDPR privacy controls.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return <InfoPage slug="privacy" />;
}
