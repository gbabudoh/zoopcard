"use client";

import { Search, TrendingUp } from "lucide-react";

const trends = [
  { tag: "TechInnovation", zoops: "12.4K" },
  { tag: "CommunityFirst", zoops: "8.2K" },
  { tag: "SaferSpaces", zoops: "6.1K" },
  { tag: "OpenSource", zoops: "4.7K" },
  { tag: "DigitalWellbeing", zoops: "3.9K" },
];

const suggestedUsers = [
  { name: "SafeSpace Hub", handle: "@safespace", avatar: "S" },
  { name: "Community Voice", handle: "@comvoice", avatar: "C" },
  { name: "Open Talk", handle: "@opentalk", avatar: "O" },
];

export default function RightPanel() {
  return (
    <aside className="sticky top-0 h-screen w-80 py-6 px-4 hidden xl:block">
      {/* Search */}
      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
        <input
          type="text"
          placeholder="Search zoopcard"
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
        />
      </div>

      {/* Trending */}
      <div className="bg-card rounded-2xl border border-border p-4 mb-4">
        <h3 className="font-bold text-base flex items-center gap-2 mb-4">
          <TrendingUp className="w-4 h-4 text-accent" />
          Trending Zoops
        </h3>
        <div className="space-y-3">
          {trends.map((trend) => (
            <div
              key={trend.tag}
              className="cursor-pointer hover:bg-subtle -mx-2 px-2 py-1.5 rounded-lg transition-colors"
            >
              <p className="font-semibold text-sm text-accent-hover">
                #{trend.tag}
              </p>
              <p className="text-xs text-muted">{trend.zoops} zoops</p>
            </div>
          ))}
        </div>
      </div>

      {/* Suggested */}
      <div className="bg-card rounded-2xl border border-border p-4">
        <h3 className="font-bold text-base mb-4">Who to follow</h3>
        <div className="space-y-3">
          {suggestedUsers.map((user) => (
            <div key={user.handle} className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-subtle border border-border flex items-center justify-center text-text-primary font-bold text-xs">
                {user.avatar}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{user.name}</p>
                <p className="text-xs text-muted truncate">{user.handle}</p>
              </div>
              <button className="text-xs font-semibold px-3.5 py-1.5 rounded-full bg-cta-dark text-cta-dark-text hover:bg-cta-dark-hover transition-colors cursor-pointer">
                Follow
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-4 px-2 text-xs text-muted space-x-2">
        <span>Terms</span>
        <span>Privacy</span>
        <span>About</span>
        <span>© 2026 zoopcard</span>
      </div>
    </aside>
  );
}
