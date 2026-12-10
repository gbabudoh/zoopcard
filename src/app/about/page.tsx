import type { Metadata } from "next";
import InfoPage from "@/components/legal/InfoPage";

export const metadata: Metadata = {
  title: "About",
  description:
    "Learn about zoopcard — a calmer, safer social conversation platform built around Open, Circle, and Closed Card-Rails.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return <InfoPage slug="about" />;
}
