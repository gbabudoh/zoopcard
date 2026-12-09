import type { Metadata } from "next";
import ExploreView from "@/components/explore/ExploreView";

export const metadata: Metadata = {
  title: "Explore — zoopcard",
  description: "Discover trending topics, open cards, circles, and creators on zoopcard.",
};

export default function ExplorePage() {
  return <ExploreView />;
}
