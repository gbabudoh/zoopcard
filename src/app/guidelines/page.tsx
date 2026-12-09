import type { Metadata } from "next";
import InfoPage from "@/components/legal/InfoPage";

export const metadata: Metadata = {
  title: "Community Guidelines — zoopcard",
};

export default function GuidelinesPage() {
  return <InfoPage slug="guidelines" />;
}
