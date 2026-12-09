import type { Metadata } from "next";
import InfoPage from "@/components/legal/InfoPage";

export const metadata: Metadata = {
  title: "Terms of Service — zoopcard",
};

export default function TermsPage() {
  return <InfoPage slug="terms" />;
}
