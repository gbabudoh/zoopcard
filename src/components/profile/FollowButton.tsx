"use client";

import { useState } from "react";

export default function FollowButton({
  userId,
  initialFollowing,
  followLabel = "Follow",
  onToggle,
}: {
  userId: string;
  initialFollowing: boolean;
  followLabel?: string;
  onToggle?: (nextFollowing: boolean) => void;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [prevInitial, setPrevInitial] = useState(initialFollowing);
  const [pending, setPending] = useState(false);

  if (initialFollowing !== prevInitial) {
    setPrevInitial(initialFollowing);
    setFollowing(initialFollowing);
  }

  async function handleClick() {
    if (pending) return;
    const optimistic = !following;
    setFollowing(optimistic);
    onToggle?.(optimistic);
    setPending(true);

    try {
      const res = await fetch("/api/follows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: userId }),
      });

      if (res.ok) {
        const data = await res.json();
        const serverFollowing = !!data.following;
        if (serverFollowing !== optimistic) {
          setFollowing(serverFollowing);
          onToggle?.(serverFollowing);
        }
        window.dispatchEvent(new Event("zoopcard-follow-change"));
      } else {
        setFollowing(!optimistic);
        onToggle?.(!optimistic);
      }
    } catch {
      setFollowing(!optimistic);
      onToggle?.(!optimistic);
    } finally {
      setPending(false);
    }
  }

  if (following) {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        aria-pressed="true"
        className="group min-w-[88px] text-center text-xs font-semibold px-3.5 py-1.5 rounded-full bg-subtle text-text-primary border border-border hover:bg-badge-closed-bg hover:text-badge-closed-text hover:border-badge-closed-text/30 transition-colors cursor-pointer shrink-0 disabled:opacity-60"
      >
        <span className="group-hover:hidden">Following</span>
        <span className="hidden group-hover:inline">Unfollow</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      aria-pressed="false"
      className="min-w-[88px] text-center text-xs font-semibold px-3.5 py-1.5 rounded-full bg-cta-dark text-cta-dark-text hover:bg-cta-dark-hover transition-colors cursor-pointer shrink-0 disabled:opacity-60"
    >
      {followLabel}
    </button>
  );
}
