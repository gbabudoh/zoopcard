import { Suspense } from "react";
import type { Metadata } from "next";
import NotificationsView from "@/components/notifications/NotificationsView";

export const metadata: Metadata = {
  title: "Notifications — zoopcard",
  description: "Stay on top of card requests, mentions, likes, and new followers on zoopcard.",
};

export default function NotificationsPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-muted">Loading...</div>}>
      <NotificationsView />
    </Suspense>
  );
}
