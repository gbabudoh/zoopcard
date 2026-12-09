"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";

interface EmojiEntry {
  char: string;
  keywords: string;
}

const CATEGORIES: { id: string; label: string; icon: string; items: EmojiEntry[] }[] = [
  {
    id: "smileys",
    label: "Smileys",
    icon: "😀",
    items: [
      { char: "😀", keywords: "grin smile happy" },
      { char: "😂", keywords: "laugh cry funny lol" },
      { char: "🥹", keywords: "touched tear happy" },
      { char: "😊", keywords: "blush warm smile" },
      { char: "😍", keywords: "love heart eyes" },
      { char: "🤩", keywords: "star struck wow" },
      { char: "🤔", keywords: "think hmm" },
      { char: "😎", keywords: "cool sunglasses" },
      { char: "🥳", keywords: "party celebrate" },
      { char: "😌", keywords: "calm relieved peace" },
      { char: "😅", keywords: "sweat nervous laugh" },
      { char: "😭", keywords: "cry sad sob" },
      { char: "🤯", keywords: "mind blown shock" },
      { char: "😴", keywords: "sleep tired" },
      { char: "🤗", keywords: "hug warm" },
      { char: "🫡", keywords: "salute respect" },
    ],
  },
  {
    id: "gestures",
    label: "Hands",
    icon: "👍",
    items: [
      { char: "👍", keywords: "thumbs up yes good" },
      { char: "👏", keywords: "clap applause bravo" },
      { char: "🙌", keywords: "celebrate hands praise" },
      { char: "🙏", keywords: "please thank pray" },
      { char: "🤝", keywords: "handshake deal agree" },
      { char: "👋", keywords: "wave hello bye" },
      { char: "✌️", keywords: "peace victory" },
      { char: "💪", keywords: "strong muscle" },
      { char: "🫶", keywords: "heart hands love" },
      { char: "👀", keywords: "eyes look watch" },
      { char: "✍️", keywords: "write note" },
      { char: "☝️", keywords: "point up idea" },
    ],
  },
  {
    id: "hearts",
    label: "Symbols",
    icon: "❤️",
    items: [
      { char: "❤️", keywords: "red heart love" },
      { char: "🧡", keywords: "orange heart warm" },
      { char: "💚", keywords: "green heart" },
      { char: "✨", keywords: "sparkles magic shine" },
      { char: "🔥", keywords: "fire hot lit" },
      { char: "💯", keywords: "100 percent perfect" },
      { char: "⚡", keywords: "zap lightning fast" },
      { char: "💡", keywords: "idea bulb light" },
      { char: "🎯", keywords: "target goal bullseye" },
      { char: "✅", keywords: "check done yes" },
      { char: "🚀", keywords: "rocket launch ship" },
      { char: "📌", keywords: "pin important" },
    ],
  },
  {
    id: "food",
    label: "Food & Fun",
    icon: "☕",
    items: [
      { char: "🎉", keywords: "party confetti celebrate" },
      { char: "☕", keywords: "coffee tea morning" },
      { char: "🍲", keywords: "food pot stew jollof" },
      { char: "🍕", keywords: "pizza food" },
      { char: "🍰", keywords: "cake dessert birthday" },
      { char: "🌍", keywords: "earth world globe" },
      { char: "🌞", keywords: "sun bright morning" },
      { char: "🌙", keywords: "moon night" },
      { char: "🎵", keywords: "music song note" },
      { char: "📸", keywords: "camera photo" },
      { char: "📚", keywords: "books read learn" },
      { char: "💻", keywords: "laptop code work" },
    ],
  },
];

export default function EmojiPicker({
  onSelect,
  onClose,
}: {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}) {
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[0].id);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    function handlePointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [onClose]);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      return CATEGORIES.flatMap((c) => c.items).filter(
        (item) => item.keywords.includes(q) || item.char === q
      );
    }
    return CATEGORIES.find((c) => c.id === activeCategory)?.items ?? CATEGORIES[0].items;
  }, [activeCategory, search]);

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-label="Emoji picker"
      className="absolute top-full left-0 mt-1.5 w-72 bg-card border border-border rounded-2xl shadow-lg p-2.5 z-20"
    >
      {/* Search */}
      <div className="relative mb-2">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search emoji..."
          className="w-full pl-8 pr-3 py-1.5 rounded-full bg-subtle border border-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent"
        />
      </div>

      {/* Category Tabs */}
      {!search.trim() && (
        <div className="grid grid-cols-4 gap-1 mb-2 p-1 rounded-xl bg-subtle border border-border">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                title={cat.label}
                aria-label={cat.label}
                className={`py-1 rounded-lg text-sm transition-colors cursor-pointer ${
                  active ? "bg-card border border-border" : "hover:bg-card/60"
                }`}
              >
                {cat.icon}
              </button>
            );
          })}
        </div>
      )}

      {/* Emoji Grid */}
      {visibleItems.length > 0 ? (
        <div className="grid grid-cols-8 gap-1 max-h-44 overflow-y-auto">
          {visibleItems.map((item) => (
            <button
              key={item.char}
              type="button"
              onClick={() => onSelect(item.char)}
              className="h-8 w-8 flex items-center justify-center rounded-lg text-lg hover:bg-subtle transition-colors cursor-pointer"
            >
              {item.char}
            </button>
          ))}
        </div>
      ) : (
        <p className="py-6 text-center text-xs text-muted">No matching emojis</p>
      )}
    </div>
  );
}
