import type { Metadata } from "next";
import BookmarksView from "@/components/bookmarks/BookmarksView";

export const metadata: Metadata = {
  title: "Bookmarks — zoopcard",
  description: "Your privately saved zoops and card-rail threads on zoopcard.",
};

export default function BookmarksPage() {
  return <BookmarksView />;
}
