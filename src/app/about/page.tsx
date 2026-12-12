import type { Metadata } from "next";
import InfoPage from "@/components/legal/InfoPage";

export const metadata: Metadata = {
  title: "About",
  description:
    "Why zoopcard: social media on your terms. Choose Open, Closed, or Circle before you post, with clean card rails and no outrage algorithms.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return <InfoPage slug="about" />;
}
