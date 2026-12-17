"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Ban, Calendar, CheckCircle2, Link2, Loader2, Mail, MapPin, Volume2, VolumeX } from "lucide-react";
import ZoopCard from "@/components/zoop/ZoopCard";
import FollowListModal from "@/components/profile/FollowListModal";
import FollowButton from "@/components/profile/FollowButton";
import Avatar from "@/components/ui/Avatar";
import { countryCodeToFlag, countryCodeToName } from "@/lib/country-flag";
import type { ZoopData } from "@/types";

interface PublicProfile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  headline?: string;
  website?: string;
  countryCode?: string;
  city?: string;
  avatar: string | null;
  coverImage: string | null;
  verified: boolean;
  isOnline?: boolean;
  createdAt: string;
  followers: number;
  following: number;
  zoopCount: number;
  isFollowing: boolean;
  followsYou?: boolean;
  isMuted?: boolean;
  isBlocked?: boolean;
  blockedByOther?: boolean;
  isSelf: boolean;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatJoined(iso: string): string {
  const d = new Date(iso);
  return `Joined ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export default function PublicProfileView({ username }: { username: string }) {
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [zoops, setZoops] = useState<ZoopData[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [followModal, setFollowModal] = useState<"following" | "followers" | null>(null);
  const [safetyBusy, setSafetyBusy] = useState<"mute" | "block" | null>(null);

  async function handleToggleMute() {
    if (!profile || safetyBusy) return;
    setSafetyBusy("mute");
    try {
      const res = await fetch("/api/mutes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: profile.id }),
      });
      if (res.ok) {
        const data = await res.json();
        setProfile((prev) => (prev ? { ...prev, isMuted: !!data.muted } : prev));
      }
    } finally {
      setSafetyBusy(null);
    }
  }

  async function handleToggleBlock() {
    if (!profile || safetyBusy) return;
    setSafetyBusy("block");
    try {
      const res = await fetch("/api/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: profile.id }),
      });
      if (res.ok) {
        const data = await res.json();
        const blocked = !!data.blocked;
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                isBlocked: blocked,
                isFollowing: blocked ? false : prev.isFollowing,
                followsYou: blocked ? false : prev.followsYou,
              }
            : prev
        );
        if (blocked) setZoops([]);
      }
    } finally {
      setSafetyBusy(null);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/users/${encodeURIComponent(username)}`, { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 404) return { notFound: true };
        if (!res.ok) {
          const payload = await res.json().catch(() => null);
          throw new Error(payload?.error ?? "Unable to load profile right now.");
        }
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        if (data?.profile) {
          setProfile(data.profile);
          setZoops(Array.isArray(data.zoops) ? data.zoops : []);
          setLoadError(null);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setLoadError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (loading) {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-sm text-muted">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading profile...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="p-12 text-center space-y-3">
        <p className="text-sm font-semibold text-text-primary">{loadError}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-1.5 rounded-full bg-cta-dark text-cta-dark-text text-xs font-semibold hover:bg-cta-dark-hover cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="p-12 text-center space-y-2">
        <p className="text-sm font-semibold text-text-primary">Account not found</p>
        <Link href="/explore" className="text-xs font-semibold text-accent hover:underline">
          Browse Explore
        </Link>
      </div>
    );
  }

  return (
    <div className="pb-20 lg:pb-6">
      <header className="sticky top-0 z-40 bg-card/85 backdrop-blur-md border-b border-border px-4 h-14 flex items-center gap-4">
        <Link
          href="/"
          aria-label="Back to home"
          className="p-2 -ml-2 rounded-full text-text-primary hover:bg-subtle transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <h1 className="text-base font-bold text-text-primary truncate">
              {profile.displayName}
            </h1>
            {profile.verified && <CheckCircle2 className="w-4 h-4 text-accent flex-shrink-0" />}
          </div>
          <p className="text-xs text-muted">
            {profile.zoopCount} {profile.zoopCount === 1 ? "Zoop" : "Zoops"}
          </p>
        </div>
      </header>

      {/* Cover Banner */}
      <div className="h-36 sm:h-44 bg-subtle border-b border-border relative overflow-hidden">
        {profile.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.coverImage} alt="Profile cover" width={1200} height={320} className="w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 opacity-40 bg-[radial-gradient(circle_at_20%_30%,var(--accent-tint)_0%,transparent_55%)]" />
        )}
      </div>

      {/* Info */}
      <div className="px-4 pb-4 border-b border-border">
        <div className="flex flex-col items-start sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 mb-3 relative z-10">
          <div className="relative w-24 h-24 -mt-15 shrink-0 aspect-square">
            <div className="w-full h-full rounded-full p-1 bg-card ring-1 ring-border shadow-sm">
              <div className="w-full h-full rounded-full bg-cta-dark text-cta-dark-text overflow-hidden ring-1 ring-black/10 dark:ring-white/15 flex items-center justify-center text-2xl font-bold">
                <Avatar src={profile.avatar} name={profile.displayName} />
              </div>
            </div>
            {profile.isOnline && (
              <span
                title="Online"
                aria-label="Online"
                className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-500 ring-3 ring-card"
              />
            )}
          </div>

          <div className="w-full sm:w-auto pb-1 flex items-center justify-end gap-2">
            {profile.isSelf ? (
              <Link
                href="/profile"
                className="px-4 py-1.5 rounded-full text-xs font-semibold bg-subtle border border-border text-text-primary hover:border-text-muted/50 transition-colors"
              >
                Edit profile
              </Link>
            ) : (
              <div className="w-full sm:w-auto flex flex-nowrap items-center justify-end gap-1.5 overflow-x-auto no-scrollbar">
                {!profile.isBlocked && !profile.blockedByOther && (
                  <>
                    <Link
                      href={`/messages?with=${encodeURIComponent(profile.id)}`}
                      aria-label={`Message ${profile.displayName}`}
                      className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 bg-subtle border border-border text-text-primary hover:border-accent hover:text-accent transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Message
                    </Link>
                    <div className="shrink-0">
                      <FollowButton
                        userId={profile.id}
                        initialFollowing={profile.isFollowing}
                        onToggle={(next) =>
                          setProfile((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  isFollowing: next,
                                  followers: Math.max(0, prev.followers + (next ? 1 : -1)),
                                }
                              : prev
                          )
                        }
                      />
                    </div>
                  </>
                )}
                <button
                  type="button"
                  disabled={safetyBusy !== null}
                  onClick={() => void handleToggleMute()}
                  title={profile.isMuted ? "Unmute user" : "Mute user"}
                  className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 bg-subtle border border-border text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {profile.isMuted ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  {profile.isMuted ? "Unmute" : "Mute"}
                </button>
                <button
                  type="button"
                  disabled={safetyBusy !== null}
                  onClick={() => void handleToggleBlock()}
                  title={profile.isBlocked ? "Unblock user" : "Block user"}
                  className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                    profile.isBlocked
                      ? "bg-badge-closed-bg text-badge-closed-text"
                      : "bg-subtle border border-border text-badge-closed-text hover:bg-badge-closed-bg/50"
                  }`}
                >
                  <Ban className="w-3.5 h-3.5" />
                  {profile.isBlocked ? "Unblock" : "Block"}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mb-2.5">
          <div className="flex items-center gap-1.5">
            <h2 className="text-xl font-bold tracking-tight text-text-primary">
              {profile.displayName}
            </h2>
            {profile.verified && <CheckCircle2 className="w-4 h-4 text-accent" />}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm text-muted">@{profile.username}</p>
            {profile.isOnline && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Online
              </span>
            )}
            {profile.followsYou && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-subtle border border-border text-muted">
                Follows you
              </span>
            )}
          </div>
          {profile.headline && (
            <p className="mt-1 text-xs font-medium text-accent">{profile.headline}</p>
          )}
        </div>

        {profile.bio && (
          <p className="text-[15px] text-text-primary leading-relaxed mb-3 whitespace-pre-wrap">{profile.bio}</p>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted mb-3">
          {(profile.city || profile.countryCode) && (
            <span className="inline-flex items-center gap-1 text-text-secondary">
              <MapPin className="w-3.5 h-3.5 text-muted" />
              {profile.countryCode ? `${countryCodeToFlag(profile.countryCode)} ` : ""}
              {[
                profile.city,
                profile.countryCode ? countryCodeToName(profile.countryCode) : "",
              ]
                .filter(Boolean)
                .join(", ")}
            </span>
          )}
          {profile.website && (
            <a
              href={profile.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-accent hover:underline"
            >
              <Link2 className="w-3.5 h-3.5" />
              {profile.website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}
            </a>
          )}
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {formatJoined(profile.createdAt)}
          </span>
        </div>

        <div className="flex items-center gap-4 text-sm">
          <button
            type="button"
            onClick={() => setFollowModal("following")}
            className="hover:underline cursor-pointer"
          >
            <strong className="font-bold text-text-primary">{profile.following}</strong>{" "}
            <span className="text-muted">Following</span>
          </button>
          <button
            type="button"
            onClick={() => setFollowModal("followers")}
            className="hover:underline cursor-pointer"
          >
            <strong className="font-bold text-text-primary">{profile.followers}</strong>{" "}
            <span className="text-muted">Followers</span>
          </button>
        </div>
      </div>

      {profile.isBlocked ? (
        <div className="p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-text-primary">
            You blocked @{profile.username}
          </p>
          <p className="text-xs text-muted">
            Their zoops and replies are hidden from you. Unblock to see their posts again.
          </p>
        </div>
      ) : profile.blockedByOther ? (
        <div className="p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-text-primary">
            You cannot view @{profile.username}&apos;s zoops
          </p>
        </div>
      ) : zoops.length > 0 ? (
        <div className="divide-y divide-border">
          {zoops.map((zoop) => (
            <div key={zoop.id} className="p-4">
              <ZoopCard zoop={zoop} />
            </div>
          ))}
        </div>
      ) : (
        <div className="p-12 text-center">
          <p className="text-sm font-semibold text-text-primary">No Zoop yet</p>
          <p className="text-xs text-muted mt-1">
            @{profile.username} hasn&apos;t posted any Zoop yet.
          </p>
        </div>
      )}

      {followModal && (
        <FollowListModal
          userId={profile.id}
          mode={followModal}
          onClose={() => setFollowModal(null)}
        />
      )}
    </div>
  );
}
