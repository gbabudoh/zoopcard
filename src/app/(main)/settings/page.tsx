import type { Metadata } from "next";
import SettingsView from "@/components/settings/SettingsView";

export const metadata: Metadata = {
  title: "Settings — zoopcard",
  description: "Manage your zoopcard account, card-rail defaults, privacy, and theme.",
};

export default function SettingsPage() {
  return <SettingsView />;
}
