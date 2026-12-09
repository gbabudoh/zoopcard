import type { Metadata } from "next";
import InfoPage from "@/components/legal/InfoPage";

export const metadata: Metadata = {
  title: "About — zoopcard",
};

export default function AboutPage() {
  return <InfoPage slug="about" />;
}
