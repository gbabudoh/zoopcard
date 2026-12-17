"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, Eye, Globe, Loader2, MapPin } from "lucide-react";

interface ProfileViewEntry {
  id: string;
  createdAt: string;
  countryCode: string | null;
  country: string;
  city: string | null;
  flag: string;
  viewer: {
    id: string;
    username: string;
    displayName: string;
    avatar: string | null;
    verified: boolean;
  } | null;
}

function formatViewedAt(iso: string): { relative: string; exact: string } {
  const date = new Date(iso);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  let relative = "Just now";
  if (diffSec >= 60 && diffSec < 3600) relative = `${Math.floor(diffSec / 60)}m ago`;
  else if (diffSec >= 3600 && diffSec < 86400) relative = `${Math.floor(diffSec / 3600)}h ago`;
  else if (diffSec >= 86400) relative = `${Math.floor(diffSec / 86400)}d ago`;

  return {
    relative,
    exact: date.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

export default function ProfileViewsList() {
  const [totalViews, setTotalViews] = useState(0);
  const [uniqueViewers, setUniqueViewers] = useState(0);
  const [views, setViews] = useState<ProfileViewEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/profile-views", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error ?? "Unable to load profile views right now.");
        }
        return data;
      })
      .then((data) => {
        if (!cancelled && data) {
          setTotalViews(data.totalViews ?? 0);
          setUniqueViewers(data.uniqueViewers ?? 0);
          setViews(Array.isArray(data.views) ? data.views : []);
          setError(null);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="pb-20 lg:pb-6">
      <header className="sticky top-0 z-40 bg-card/85 backdrop-blur-md border-b border-border px-4 py-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              aria-label="Back to home"
              className="p-2 -ml-2 rounded-full text-text-primary hover:bg-subtle transition-colors lg:hidden"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <Eye className="w-5 h-5 text-accent" />
            <h1 className="text-lg font-bold tracking-tight text-text-primary">Profile Views</h1>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted">
            <span>
              <strong className="text-text-primary">{totalViews}</strong> views
            </span>
            <span>·</span>
            <span>
              <strong className="text-text-primary">{uniqueViewers}</strong> viewers
            </span>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="p-12 flex items-center justify-center gap-2 text-sm text-muted">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading profile views...
        </div>
      ) : error ? (
        <div className="p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-badge-closed-text">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-1.5 rounded-full bg-cta-dark text-cta-dark-text text-xs font-semibold hover:bg-cta-dark-hover cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : views.length === 0 ? (
        <div className="p-12 text-center space-y-2">
          <div className="w-11 h-11 rounded-full bg-subtle border border-border flex items-center justify-center mx-auto text-text-muted">
            <Eye className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-text-primary">No profile views yet</p>
          <p className="text-xs text-muted max-w-xs mx-auto">
            When people visit your profile, you&apos;ll see who viewed it, their city &amp; country flag, and the exact time here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {views.map((item) => {
            const time = formatViewedAt(item.createdAt);
            const locationLabel = item.city ? `${item.city}, ${item.country}` : item.country;

            return (
              <div
                key={item.id}
                className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-subtle/50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {item.viewer ? (
                    <Link
                      href={`/u/${item.viewer.username}`}
                      className="w-10 h-10 rounded-full bg-cta-dark text-cta-dark-text overflow-hidden flex items-center justify-center font-bold text-sm shrink-0"
                    >
                      {item.viewer.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.viewer.avatar}
                          alt={item.viewer.displayName}
                          width={40}
                          height={40}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        item.viewer.displayName.charAt(0).toUpperCase()
                      )}
                    </Link>
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-subtle border border-border flex items-center justify-center text-muted shrink-0">
                      <Globe className="w-4 h-4" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {item.viewer ? (
                        <Link
                          href={`/u/${item.viewer.username}`}
                          className="text-sm font-bold text-text-primary hover:underline truncate"
                        >
                          {item.viewer.displayName}
                        </Link>
                      ) : (
                        <span className="text-sm font-semibold text-text-primary">
                          Guest Visitor
                        </span>
                      )}
                      {item.viewer?.verified && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />
                      )}
                      {item.viewer && (
                        <span className="text-xs text-muted truncate">
                          @{item.viewer.username}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-muted mt-0.5 flex-wrap">
                      <span className="inline-flex items-center gap-1">
                        <span aria-hidden="true">{item.flag}</span>
                        <MapPin className="w-3 h-3 text-accent/80" />
                        <span>{locationLabel}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-xs font-semibold text-text-primary flex items-center justify-end gap-1">
                    <Clock className="w-3 h-3 text-muted" />
                    {time.relative}
                  </p>
                  <p className="text-[11px] text-muted mt-0.5">{time.exact}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
