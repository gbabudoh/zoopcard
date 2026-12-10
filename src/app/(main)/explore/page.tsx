import type { Metadata } from "next";
import ExploreView from "@/components/explore/ExploreView";

export const metadata: Metadata = {
  title: "Explore",
  description: "Discover trending topics, open cards, circles, and creators on zoopcard.",
  alternates: { canonical: "/explore" },
};

export default function ExplorePage() {
  return <ExploreView />;
}
