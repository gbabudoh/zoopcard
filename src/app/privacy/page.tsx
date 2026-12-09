import type { Metadata } from "next";
import InfoPage from "@/components/legal/InfoPage";

export const metadata: Metadata = {
  title: "Privacy Policy — zoopcard",
};

export default function PrivacyPage() {
  return <InfoPage slug="privacy" />;
}
