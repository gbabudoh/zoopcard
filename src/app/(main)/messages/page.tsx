import { Suspense } from "react";
import type { Metadata } from "next";
import MessagesView from "@/components/messages/MessagesView";

export const metadata: Metadata = {
  title: "Messages — zoopcard",
  description: "Private, safer direct messages and message requests on zoopcard.",
};

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-muted">Loading messages...</div>}>
      <MessagesView />
    </Suspense>
  );
}
