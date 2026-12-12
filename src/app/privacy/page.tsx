import type { Metadata } from "next";
import InfoPage from "@/components/legal/InfoPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "zoopcard Privacy Policy: we only collect what you choose to share, never sell your personal data, and don't use outrage algorithms.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return <InfoPage slug="privacy" />;
}
