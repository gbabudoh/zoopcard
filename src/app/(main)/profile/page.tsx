import type { Metadata } from "next";
import ProfileView from "@/components/profile/ProfileView";

export const metadata: Metadata = {
  title: "Profile — zoopcard",
  description: "View your zoopcard profile, pinned zoops, card-rails, and liked posts.",
};

export default function ProfilePage() {
  return <ProfileView />;
}
