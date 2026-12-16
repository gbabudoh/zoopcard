"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Share2,
  X,
  Check,
  Loader2,
  Camera,
  Trash2,
  Link2,
  MapPin,
  Settings,
  LogOut,
  Megaphone,
} from "lucide-react";
import ZoopCard from "@/components/zoop/ZoopCard";
import SponsoredAdCard from "@/components/ads/SponsoredAdCard";
import FollowListModal from "@/components/profile/FollowListModal";
import FollowButton from "@/components/profile/FollowButton";
import Avatar from "@/components/ui/Avatar";
import { uploadProfileImage } from "@/lib/profile-image-upload";
import { countryCodeToFlag, countryCodeToName, getCountryOptions } from "@/lib/country-flag";
import type { ZoopData } from "@/types";

type ProfileTab = "zoops" | "rails" | "media" | "likes" | "archived" | "followers" | "following";

interface ProfileFollowUser {
  id: string;
  username: string;
  displayName: string;
  avatar: string | null;
  bio: string | null;
  verified: boolean;
  following: boolean;
  followsYou?: boolean;
  isSelf: boolean;
}

interface ProfileData {
  id: string;
  displayName: string;
  username: string;
  bio: string;
  headline?: string;
  website?: string;
  countryCode?: string;
  city?: string;
  avatar: string | null;
  coverImage: string | null;
  verified: boolean;
  createdAt: string;
  followers: number;
  following: number;
  zoopCount: number;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const tabs: { id: ProfileTab; label: string }[] = [
  { id: "zoops", label: "Zoop" },
  { id: "rails", label: "Card-Rails" },
  { id: "media", label: "Media" },
  { id: "likes", label: "Likes" },
  { id: "archived", label: "Archived" },
  { id: "followers", label: "Followers" },
  { id: "following", label: "Following" },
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
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [zoops, setZoops] = useState<ZoopData[]>([]);
  const [likedZoops, setLikedZoops] = useState<ZoopData[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<ProfileTab>("zoops");
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<"avatar" | "cover" | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [followModal, setFollowModal] = useState<"following" | "followers" | null>(null);
  const [followList, setFollowList] = useState<ProfileFollowUser[]>([]);
  const [followListLoading, setFollowListLoading] = useState(false);

  const [draftName, setDraftName] = useState("");
  const [draftBio, setDraftBio] = useState("");
  const [draftHeadline, setDraftHeadline] = useState("");
  const [draftWebsite, setDraftWebsite] = useState("");
  const [draftCountryCode, setDraftCountryCode] = useState("");
  const [draftCity, setDraftCity] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const countryOptions = useMemo(() => getCountryOptions(), []);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    function load() {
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
    }
    load();
    window.addEventListener("zoopcard-follow-change", load);
    return () => {
      cancelled = true;
      window.removeEventListener("zoopcard-follow-change", load);
    };
  }, []);

  useEffect(() => {
    if (activeTab !== "followers" && activeTab !== "following") return;
    let cancelled = false;
    function loadFollowTab() {
      setFollowListLoading(true);
      fetch(`/api/follows?type=${activeTab}&userId=me`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && Array.isArray(data?.users)) {
            setFollowList(data.users);
          }
        })
        .finally(() => {
          if (!cancelled) setFollowListLoading(false);
        });
    }
    loadFollowTab();
    window.addEventListener("zoopcard-follow-change", loadFollowTab);
    return () => {
      cancelled = true;
      window.removeEventListener("zoopcard-follow-change", loadFollowTab);
    };
  }, [activeTab]);

  const displayedZoops = useMemo(() => {
    if (activeTab === "archived") return zoops.filter((z) => !!z.archived);
    if (activeTab === "media") return zoops.filter((z) => !z.archived && z.media.length > 0);
    if (activeTab === "rails") return zoops.filter((z) => !z.archived && z.cardCount > 0);
    if (activeTab === "likes") return likedZoops;
    return zoops.filter((z) => !z.archived);
  }, [zoops, likedZoops, activeTab]);

  async function handleImagePicked(file: File | undefined, kind: "avatar" | "cover") {
    if (!file || !profile) return;
    setUploadingKind(kind);
    setUploadError(null);

    try {
      const { storedValue, previewUrl } = await uploadProfileImage(file, kind);

      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          kind === "avatar" ? { avatar: storedValue } : { coverImage: storedValue }
        ),
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(payload?.error ?? "Could not save image.");
      }

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              avatar: kind === "avatar" ? payload?.profile?.avatar ?? previewUrl : prev.avatar,
              coverImage:
                kind === "cover" ? payload?.profile?.coverImage ?? previewUrl : prev.coverImage,
            }
          : prev
      );
      router.refresh();
    } catch (err) {
      setUploadError((err as Error).message);
    } finally {
      setUploadingKind(null);
    }
  }

  async function handleRemoveImage(kind: "avatar" | "cover") {
    if (!profile) return;
    setUploadingKind(kind);
    setUploadError(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(kind === "avatar" ? { avatar: null } : { coverImage: null }),
      });
      if (res.ok) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                avatar: kind === "avatar" ? null : prev.avatar,
                coverImage: kind === "cover" ? null : prev.coverImage,
              }
            : prev
        );
        router.refresh();
      }
    } finally {
      setUploadingKind(null);
    }
  }

  function openEditor() {
    if (!profile) return;
    setDraftName(profile.displayName);
    setDraftBio(profile.bio);
    setDraftHeadline(profile.headline ?? "");
    setDraftWebsite(profile.website ?? "");
    setDraftCountryCode(profile.countryCode ?? "");
    setDraftCity(profile.city ?? "");
    setSaveError(null);
    setUploadError(null);
    setEditing(true);
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || saving) return;
    setSaving(true);
    setSaveError(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: draftName,
          bio: draftBio,
          headline: draftHeadline,
          website: draftWebsite,
          countryCode: draftCountryCode,
          city: draftCity,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setSaveError(data?.error ?? "Could not save profile.");
        return;
      }
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: data.profile.displayName,
              bio: data.profile.bio ?? "",
              headline: data.profile.headline ?? "",
              website: data.profile.website ?? "",
              countryCode: data.profile.countryCode ?? "",
              city: data.profile.city ?? "",
            }
          : prev
      );
      setEditing(false);
      router.refresh();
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
      {/* Hidden File Inputs */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          void handleImagePicked(e.target.files?.[0], "avatar");
          e.target.value = "";
        }}
      />
      <input
        ref={coverInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          void handleImagePicked(e.target.files?.[0], "cover");
          e.target.value = "";
        }}
      />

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

        <div className="ml-auto flex items-center gap-1.5 lg:hidden">
          <Link
            href="/adrail"
            aria-label="AdRAIL Monetization"
            title="AdRAIL"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-accent-tint text-accent text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>AdRAIL</span>
          </Link>
          <Link
            href="/settings"
            aria-label="Settings"
            title="Settings"
            className="p-2 rounded-full text-text-primary hover:bg-subtle transition-colors"
          >
            <Settings className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/welcome" })}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-subtle border border-border text-xs font-semibold text-badge-closed-text hover:bg-badge-closed-bg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      {/* Cover Banner */}
      <div className="h-36 sm:h-44 bg-subtle border-b border-border relative overflow-hidden group">
        {profile.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile.coverImage}
            alt="Profile cover"
            width={1200}
            height={320}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 opacity-40 bg-[radial-gradient(circle_at_20%_30%,var(--accent-tint)_0%,transparent_55%)]" />
        )}

        {/* Cover Upload / Remove Controls */}
        <div className="absolute top-3 right-3 flex flex-col items-end gap-1 z-10">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              disabled={uploadingKind === "cover"}
              title="Recommended: 1500 × 500 px (3:1) · JPG, PNG, WebP or GIF · Max 10 MB"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white text-xs font-medium backdrop-blur-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {uploadingKind === "cover" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <span>{profile.coverImage ? "Change cover" : "Add cover"}</span>
            </button>

            {profile.coverImage && (
              <button
                type="button"
                onClick={() => handleRemoveImage("cover")}
                disabled={uploadingKind === "cover"}
                aria-label="Remove cover image"
                title="Remove cover image"
                className="p-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white backdrop-blur-sm transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {!profile.coverImage && (
            <span className="px-2 py-0.5 rounded-full bg-black/35 text-white/90 text-[10px] font-medium backdrop-blur-sm">
              1500 × 500 px · Max 10 MB
            </span>
          )}
        </div>
      </div>

      {/* Profile Info */}
      <div className="px-4 pb-4 border-b border-border">
        <div className="flex items-end justify-between gap-3 -mt-12 mb-3 relative z-10">
          {/* Avatar with Camera Overlay */}
          <div className="relative shrink-0">
            <div className="w-24 h-24 shrink-0 aspect-square rounded-full p-1 bg-card ring-1 ring-border shadow-sm">
              <div className="w-full h-full rounded-full bg-cta-dark text-cta-dark-text overflow-hidden ring-1 ring-black/10 dark:ring-white/15 flex items-center justify-center text-2xl font-bold">
                <Avatar src={profile.avatar} name={profile.displayName} />
              </div>
            </div>

            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={uploadingKind === "avatar"}
              aria-label="Upload profile photo"
              title="Upload profile photo"
              className="absolute bottom-0 right-0 p-1.5 rounded-full bg-card border border-border text-text-primary hover:border-accent hover:text-accent transition-colors cursor-pointer shadow-sm"
            >
              {uploadingKind === "avatar" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
            </button>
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

        {uploadError && (
          <p className="mb-2 text-xs font-medium text-badge-closed-text">{uploadError}</p>
        )}

        {/* Name & Handle */}
        <div className="mb-2.5">
          <div className="flex items-center gap-1.5">
            <h2 className="text-xl font-bold tracking-tight text-text-primary">
              {profile.displayName}
            </h2>
            {profile.verified && <CheckCircle2 className="w-4 h-4 text-accent" />}
          </div>
          <p className="text-sm text-muted">@{profile.username}</p>
          {profile.headline && (
            <p className="mt-1 text-xs font-medium text-accent">{profile.headline}</p>
          )}
        </div>

        {/* Bio */}
        {profile.bio && (
          <p className="text-[15px] text-text-primary leading-relaxed mb-3 whitespace-pre-wrap">{profile.bio}</p>
        )}

        {/* Metadata Row */}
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

        {/* Follow Stats */}
        <div className="flex items-center gap-4 text-sm">
          <button
            type="button"
            onClick={() => setFollowModal("following")}
            className="hover:underline cursor-pointer"
          >
            <strong className="font-bold text-text-primary">
              {formatStat(profile.following)}
            </strong>{" "}
            <span className="text-muted">Following</span>
          </button>
          <button
            type="button"
            onClick={() => setFollowModal("followers")}
            className="hover:underline cursor-pointer"
          >
            <strong className="font-bold text-text-primary">
              {formatStat(profile.followers)}
            </strong>{" "}
            <span className="text-muted">Followers</span>
          </button>
        </div>
      </div>

      {/* Profile Tabs */}
      <nav
        aria-label="Profile sections"
        className="flex items-center border-b border-border px-1 sm:px-2 overflow-x-auto no-scrollbar"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-fit px-2 sm:px-3 py-3 text-xs sm:text-sm whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? "font-bold text-text-primary border-accent"
                  : "font-medium text-muted border-transparent hover:text-text-primary"
              }`}
            >
              {tab.id === "rails" ? (
                <>
                  <span className="sm:hidden">Rails</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </>
              ) : (
                tab.label
              )}
            </button>
          );
        })}
      </nav>

      {/* Profile Feed or Follow Lists */}
      {activeTab === "followers" || activeTab === "following" ? (
        followListLoading ? (
          <div className="p-12 flex items-center justify-center gap-2 text-sm text-muted">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading {activeTab}...
          </div>
        ) : followList.length > 0 ? (
          <div className="divide-y divide-border">
            {followList.map((u) => (
              <div
                key={u.id}
                className="px-4 py-3.5 flex items-start justify-between gap-3 hover:bg-subtle/50 transition-colors"
              >
                <Link href={`/u/${u.username}`} className="flex items-start gap-3 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-cta-dark text-cta-dark-text overflow-hidden flex items-center justify-center font-bold text-sm shrink-0">
                    {u.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={u.avatar} alt={u.displayName} width={40} height={40} className="w-full h-full object-cover" />
                    ) : (
                      u.displayName.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="text-sm font-bold text-text-primary truncate hover:underline">
                        {u.displayName}
                      </span>
                      {u.verified && <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />}
                      {u.followsYou && !u.isSelf && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-subtle border border-border text-muted">
                          Follows you
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted truncate">@{u.username}</p>
                    {u.bio && (
                      <p className="text-xs text-text-secondary mt-1 line-clamp-2">{u.bio}</p>
                    )}
                  </div>
                </Link>

                {!u.isSelf && (
                  <FollowButton
                    userId={u.id}
                    initialFollowing={u.following}
                    onToggle={(next) =>
                      setFollowList((prev) =>
                        prev.map((row) => (row.id === u.id ? { ...row, following: next } : row))
                      )
                    }
                  />
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-text-primary">
              {activeTab === "followers" ? "No followers yet" : "Not following anyone yet"}
            </p>
            <p className="text-xs text-muted mt-1">
              {activeTab === "followers"
                ? "People who follow you will appear here."
                : "Creators you follow will appear here."}
            </p>
          </div>
        )
      ) : displayedZoops.length > 0 ? (
        <div className="divide-y divide-border">
          {activeTab === "zoops" && (
            <div className="p-4">
              <SponsoredAdCard kind="ADRAIL" creatorId={profile.id} compact />
            </div>
          )}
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
                          avatar: profile.avatar,
                        },
                      }
                    : zoop
                }
                onRemoved={(id) =>
                  setZoops((prev) => prev.filter((item) => item.id !== id))
                }
                onArchivedChange={(id, archived) =>
                  setZoops((prev) =>
                    prev.map((item) => (item.id === id ? { ...item, archived } : item))
                  )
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
              ? "Zoop you like will appear here."
              : activeTab === "archived"
              ? "Archived zoops are hidden from public feeds and appear here."
              : "Zoop you post will appear here."}
          </p>
        </div>
      )}

      {/* Edit Profile Modal */}
      {editing &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit profile"
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="w-full max-w-lg max-h-[90vh] bg-card border border-border rounded-2xl shadow-xl flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between shrink-0">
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

              <form id="edit-profile-form" onSubmit={saveProfile} className="p-4 space-y-4 overflow-y-auto">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-full bg-subtle border border-border text-xs font-medium text-text-primary hover:border-text-muted/50 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Camera className="w-3.5 h-3.5 text-accent" />
                    Change Avatar
                  </button>
                  {profile.avatar && (
                    <button
                      type="button"
                      onClick={() => handleRemoveImage("avatar")}
                      className="text-xs font-medium text-badge-closed-text hover:underline cursor-pointer"
                    >
                      Remove avatar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-full bg-subtle border border-border text-xs font-medium text-text-primary hover:border-text-muted/50 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Camera className="w-3.5 h-3.5 text-accent" />
                    Change Cover
                  </button>
                </div>

                <p className="text-[11px] text-muted">
                  Cover: 1500 × 500 px (3:1) · Avatar: 400 × 400 px (1:1) · JPG, PNG, WebP or GIF up to 10 MB
                </p>

                {saveError && (
                  <p className="text-xs font-medium text-badge-closed-text">{saveError}</p>
                )}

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
                  <label className="block text-xs font-medium text-muted mb-1">
                    Headline / Role <span className="text-text-muted font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={draftHeadline}
                    onChange={(e) => setDraftHeadline(e.target.value)}
                    maxLength={80}
                    placeholder="e.g. AI Architect · Founder"
                    className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Bio</label>
                  <textarea
                    value={draftBio}
                    onChange={(e) => setDraftBio(e.target.value)}
                    maxLength={160}
                    rows={3}
                    placeholder="Tell people what you zoop about..."
                    className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted resize-none focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">
                      Country <span className="text-text-muted font-normal">(optional)</span>
                    </label>
                    <select
                      value={draftCountryCode}
                      onChange={(e) => setDraftCountryCode(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent"
                    >
                      <option value="">Not specified</option>
                      {countryOptions.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.flag} {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted mb-1">
                      City <span className="text-text-muted font-normal">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={draftCity}
                      onChange={(e) => setDraftCity(e.target.value)}
                      maxLength={60}
                      placeholder="e.g. London, Lagos"
                      className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted mb-1">
                    Website <span className="text-text-muted font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={draftWebsite}
                    onChange={(e) => setDraftWebsite(e.target.value)}
                    maxLength={200}
                    placeholder="https://yourwebsite.com"
                    className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:bg-card focus:border-accent focus:ring-1 focus:ring-accent"
                  />
                </div>
              </form>
            </div>
          </div>,
          document.body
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
