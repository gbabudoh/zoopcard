import ComposeZoop from "@/components/zoop/ComposeZoop";
import ZoopCard from "@/components/zoop/ZoopCard";
import ThemeToggle from "@/components/layout/ThemeToggle";
import type { ZoopData } from "@/types";

// Demo feed data for the scaffold
const demoZoops: ZoopData[] = [
  {
    id: "1",
    content:
      "Just launched zoopcard! 🎉 A place where conversations feel real, safe, and human. No algorithms forcing rage — just your people, your zoops, your card-rails.\n\nOpen cards for public chat. Closed cards for curated discussions. You choose the vibe.",
    media: [],
    author: {
      id: "u1",
      username: "zoopcard",
      displayName: "zoopcard",
      avatar: null,
      bio: "The safer social platform",
      verified: true,
    },
    cardType: "OPEN",
    cardCount: 24,
    likeCount: 342,
    rezoopCount: 89,
    viewCount: 5200,
    isRezoop: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
    liked: true,
    bookmarked: false,
  },
  {
    id: "2",
    content:
      "The card-rail system is genius. I posted a question with a Closed Card and only got thoughtful responses from people I approved. No trolls, no spam. This is what social media should feel like. 💚",
    media: [],
    author: {
      id: "u2",
      username: "amara_ng",
      displayName: "Amara",
      avatar: null,
      bio: "Community builder",
      verified: false,
    },
    cardType: "CLOSED",
    cardCount: 7,
    likeCount: 128,
    rezoopCount: 31,
    viewCount: 1800,
    isRezoop: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    liked: false,
    bookmarked: true,
  },
  {
    id: "3",
    content:
      "Circle cards + close friends = the group chat energy Twitter never had. Posted a food recipe on a Circle card and my followers turned it into a whole cooking thread 😂🍲",
    media: ["placeholder"],
    author: {
      id: "u3",
      username: "chefkola",
      displayName: "Chef Kola",
      avatar: null,
      bio: "Food is love",
      verified: false,
    },
    cardType: "CIRCLE",
    cardCount: 15,
    likeCount: 94,
    rezoopCount: 12,
    viewCount: 920,
    isRezoop: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    liked: false,
    bookmarked: false,
  },
  {
    id: "4",
    content:
      "Thread on why zoopcard's approach to moderation is different:\n\n1. Card types give YOU the power\n2. No quote-dunk culture — re-zoops keep it respectful\n3. Card-rails keep conversations structured\n4. Your community, your rules",
    media: [],
    author: {
      id: "u4",
      username: "techethics",
      displayName: "Digital Ethics Lab",
      avatar: null,
      bio: "Building a better internet",
      verified: true,
    },
    cardType: "OPEN",
    cardCount: 42,
    likeCount: 567,
    rezoopCount: 203,
    viewCount: 12400,
    isRezoop: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 8).toISOString(),
    liked: false,
    bookmarked: false,
  },
];

export default function HomePage() {
  return (
    <div>
      {/* Header */}
      <header className="sticky top-0 z-40 bg-card/80 backdrop-blur-md border-b border-border">
        <div className="flex items-center px-4 h-14">
          {/* Mobile logo & theme toggle */}
          <div className="lg:hidden flex items-center justify-between w-full">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
                <span className="text-white font-bold text-xs">Z</span>
              </div>
              <span className="text-base font-bold tracking-tight text-text-primary">zoopcard</span>
            </div>
            <ThemeToggle variant="compact" />
          </div>
          <div className="hidden lg:flex items-center gap-6 w-full">
            <button className="flex-1 py-3 text-sm font-bold text-text-primary border-b-2 border-accent">
              For You
            </button>
            <button className="flex-1 py-3 text-sm font-medium text-muted hover:text-foreground transition-colors">
              Following
            </button>
            <button className="flex-1 py-3 text-sm font-medium text-muted hover:text-foreground transition-colors">
              Trending
            </button>
          </div>
        </div>
      </header>

      {/* Compose */}
      <div className="p-4 border-b border-border">
        <ComposeZoop />
      </div>

      {/* Feed */}
      <div className="divide-y divide-border">
        {demoZoops.map((zoop) => (
          <div key={zoop.id} className="p-4">
            <ZoopCard zoop={zoop} />
          </div>
        ))}
      </div>
    </div>
  );
}
