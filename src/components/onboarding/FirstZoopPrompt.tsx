"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ComposeZoop from "@/components/zoop/ComposeZoop";

const ideas = [
  { emoji: "📚", text: "What's one book that changed how you think?" },
  { emoji: "💡", text: "What's a small idea you've been wanting to test?" },
  { emoji: "☕", text: "What's something quiet you've enjoyed lately?" },
  { emoji: "🛠️", text: "What's a problem you're trying to solve right now?" },
];

/** Compose screen for users who haven't posted yet: prompt + idea starters. */
export default function FirstZoopPrompt() {
  const router = useRouter();
  const [seed, setSeed] = useState({ text: "", key: 0 });

  return (
    <div className="space-y-4">
      <section className="bg-accent-tint/60 border border-accent/20 rounded-2xl p-5 space-y-3">
        <div className="space-y-1">
          <h2 className="text-lg font-bold tracking-tight text-text-primary">
            Make your first zoop 🎉
          </h2>
          <p className="text-sm text-text-secondary leading-relaxed">
            Before you share, pick your conversation mode:{" "}
            <strong className="text-text-primary">Open</strong>,{" "}
            <strong className="text-text-primary">Closed</strong>, or{" "}
            <strong className="text-text-primary">Circle</strong>.
          </p>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold text-text-muted uppercase tracking-wider">
            Some simple ideas to get you started
          </p>
          <div className="grid sm:grid-cols-2 gap-2">
            {ideas.map((idea) => (
              <button
                key={idea.text}
                type="button"
                onClick={() => setSeed((s) => ({ text: idea.text, key: s.key + 1 }))}
                className="text-left p-3 rounded-xl bg-card border border-border text-sm text-text-primary hover:border-accent transition-colors cursor-pointer"
              >
                <span className="mr-1.5" aria-hidden="true">
                  {idea.emoji}
                </span>
                {idea.text}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm font-semibold text-text-primary">
          Your turn. What would you like to share?
        </p>
      </section>

      <ComposeZoop
        key={seed.key}
        initialContent={seed.text}
        onPosted={() => router.push("/")}
      />
    </div>
  );
}
