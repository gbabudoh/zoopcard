import type { Metadata } from "next";
import ProfileViewsList from "@/components/profile/ProfileViewsList";

export const metadata: Metadata = {
  title: "Profile Views — zoopcard",
  description: "See who viewed your zoopcard profile, where they visited from, and when.",
};

export default function ProfileViewsPage() {
  return <ProfileViewsList />;
}
