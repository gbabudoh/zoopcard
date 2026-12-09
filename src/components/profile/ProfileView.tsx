"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Share2,
  X,
  Check,
  Loader2,
} from "lucide-react";
import ZoopCard from "@/components/zoop/ZoopCard";
import type { ZoopData } from "@/types";

type ProfileTab = "zoops" | "rails" | "media" | "likes";

interface ProfileData {
  id: string;
  displayName: string;
  username: string;
  bio: string;
  verified: boolean;
  createdAt: string;
  followers: number;
  following: number;
  zoopCount: number;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const tabs: { id: ProfileTab; label: string }[] = [
  { id: "zoops", label: "Zoops" },
  { id: "rails", label: "Card-Rails" },
  { id: "media", label: "Media" },
  { id: "likes", label: "Likes" },
];

function formatStat(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function formatJoined(iso: string): string {
  const d = new Date(iso);
  return `Joined ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export default function ProfileView() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [zoops, setZoops] = useState<ZoopData[]>([]);
  const [likedZoops, setLikedZoops] = useState<ZoopData[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<ProfileTab>("zoops");
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const [draftName, setDraftName] = useState("");
  const [draftBio, setDraftBio] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.profile) {
          setProfile(data.profile);
          setZoops(Array.isArray(data.zoops) ? data.zoops : []);
          setLikedZoops(Array.isArray(data.likedZoops) ? data.likedZoops : []);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const displayedZoops = useMemo(() => {
    if (activeTab === "media") return zoops.filter((z) => z.media.length > 0);
    if (activeTab === "rails") return zoops.filter((z) => z.cardCount > 0);
    if (activeTab === "likes") return likedZoops;
    return zoops;
  }, [zoops, likedZoops, activeTab]);

  function openEditor() {
    if (!profile) return;
    setDraftName(profile.displayName);
    setDraftBio(profile.bio);
    setEditing(true);
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || saving) return;
    setSaving(true);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: draftName, bio: draftBio }),
      });
      if (res.ok) {
        const data = await res.json();
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: data.profile.displayName,
                bio: data.profile.bio ?? "",
              }
            : prev
        );
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  }

  function handleShare() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-sm text-muted">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading profile...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="p-12 text-center">
        <p className="text-sm font-semibold text-text-primary">Profile unavailable</p>
        <p className="text-xs text-muted mt-1">Sign in to view your profile.</p>
      </div>
    );
  }

  return (
    <div className="pb-20 lg:pb-6">
      {/* Sticky Top Header */}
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
      <div className="h-32 sm:h-40 bg-subtle border-b border-border relative overflow-hidden">
        <div className="absolute inset-0 opacity-40 bg-[radial-gradient(circle_at_20%_30%,var(--accent-tint)_0%,transparent_55%)]" />
      </div>

      {/* Profile Info */}
      <div className="px-4 pb-4 border-b border-border">
        <div className="flex items-end justify-between -mt-10 sm:-mt-12 mb-3 relative z-10">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-cta-dark text-cta-dark-text border-4 border-card flex items-center justify-center text-2xl font-bold">
            {profile.displayName.charAt(0).toUpperCase()}
          </div>

          <div className="flex items-center gap-2 pb-1">
            <button
              type="button"
              onClick={handleShare}
              aria-label="Copy profile link"
              title="Copy profile link"
              className="p-2 rounded-full bg-subtle border border-border text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-accent" /> : <Share2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={openEditor}
              className="px-4 py-1.5 rounded-full text-xs font-semibold bg-subtle border border-border text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer"
            >
              Edit profile
            </button>
          </div>
        </div>

        {/* Name & Handle */}
        <div className="mb-2.5">
          <div className="flex items-center gap-1.5">
            <h2 className="text-xl font-bold tracking-tight text-text-primary">
              {profile.displayName}
            </h2>
            {profile.verified && <CheckCircle2 className="w-4 h-4 text-accent" />}
          </div>
          <p className="text-sm text-muted">@{profile.username}</p>
        </div>

        {/* Bio */}
        {profile.bio && (
          <p className="text-[15px] text-text-primary leading-relaxed mb-3">{profile.bio}</p>
        )}

        {/* Metadata Row */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted mb-3">
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {formatJoined(profile.createdAt)}
          </span>
        </div>

        {/* Follow Stats */}
        <div className="flex items-center gap-4 text-sm">
          <span>
            <strong className="font-bold text-text-primary">
              {formatStat(profile.following)}
            </strong>{" "}
            <span className="text-muted">Following</span>
          </span>
          <span>
            <strong className="font-bold text-text-primary">
              {formatStat(profile.followers)}
            </strong>{" "}
            <span className="text-muted">Followers</span>
          </span>
        </div>
      </div>

      {/* Profile Tabs */}
      <nav
        aria-label="Profile sections"
        className="flex items-center border-b border-border px-2 overflow-x-auto"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-fit px-3 py-3 text-sm whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? "font-bold text-text-primary border-accent"
                  : "font-medium text-muted border-transparent hover:text-text-primary"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Profile Feed */}
      {displayedZoops.length > 0 ? (
        <div className="divide-y divide-border">
          {displayedZoops.map((zoop) => (
            <div key={zoop.id} className="p-4">
              <ZoopCard
                zoop={
                  zoop.author.id === profile.id
                    ? {
                        ...zoop,
                        author: {
                          ...zoop.author,
                          displayName: profile.displayName,
                          bio: profile.bio,
                        },
                      }
                    : zoop
                }
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="p-12 text-center">
          <p className="text-sm font-semibold text-text-primary">Nothing here yet</p>
          <p className="text-xs text-muted mt-1">
            {activeTab === "likes"
              ? "Zoops you like will appear here."
              : "Zoops you post will appear here."}
          </p>
        </div>
      )}

      {/* Edit Profile Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit profile"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  aria-label="Close"
                  className="p-1.5 rounded-full text-muted hover:text-text-primary hover:bg-subtle transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <h3 className="text-sm font-bold text-text-primary">Edit profile</h3>
              </div>
              <button
                type="submit"
                form="edit-profile-form"
                disabled={saving}
                className="px-4 py-1.5 rounded-full bg-cta-dark text-cta-dark-text text-xs font-semibold hover:bg-cta-dark-hover disabled:opacity-50 transition-colors cursor-pointer"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>

            <form id="edit-profile-form" onSubmit={saveProfile} className="p-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Display Name</label>
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  maxLength={50}
                  required
                  className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Bio</label>
                <textarea
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value)}
                  maxLength={160}
                  rows={3}
                  className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary resize-none focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent"
                />
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
