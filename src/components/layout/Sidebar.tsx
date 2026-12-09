"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Home,
  Search,
  Bell,
  Bookmark,
  User,
  PenSquare,
  Compass,
  Settings,
  BookOpen,
  X,
  LogOut,
} from "lucide-react";
import ThemeToggle from "@/components/layout/ThemeToggle";
import ComposeZoop from "@/components/zoop/ComposeZoop";

const navItems = [
  { href: "/", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/search", label: "Search", icon: Search },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/guide", label: "User Guide", icon: BookOpen },
];

export default function Sidebar({
  user,
}: {
  user?: { name?: string | null; username?: string | null; email?: string | null };
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [composeOpen, setComposeOpen] = useState(false);

  const displayName = user?.name || "User";
  const subLabel = user?.username ? `@${user.username}` : user?.email || "";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <aside className="sticky top-0 h-screen flex flex-col justify-between py-6 px-4 w-64 border-r border-border">
      {/* Logo */}
      <div>
        <Link href="/" className="flex items-center gap-2.5 px-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center">
            <span className="text-white font-bold text-lg leading-none">Z</span>
          </div>
          <span className="text-xl font-bold tracking-tight text-text-primary">
            zoopcard
          </span>
        </Link>

        {/* Nav links */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-accent-tint text-accent font-semibold"
                    : "text-muted hover:bg-subtle hover:text-text-primary"
                }`}
              >
                <item.icon className={`w-5 h-5 ${isActive ? "text-accent" : ""}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* New Zoop button */}
        <button
          type="button"
          onClick={() => setComposeOpen(true)}
          className="mt-6 w-full py-2.5 bg-accent hover:bg-accent-hover text-white text-sm font-semibold rounded-full transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <PenSquare className="w-4 h-4" />
          New Zoop
        </button>
      </div>

      {/* Bottom theme toggle & user card */}
      <div className="space-y-2">
        <ThemeToggle variant="segmented" />
        <div className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-subtle transition-colors">
          <Link href="/profile" className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-10 h-10 rounded-full bg-cta-dark text-cta-dark-text flex items-center justify-center font-bold text-sm flex-shrink-0">
              {initial}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{displayName}</p>
              <p className="text-xs text-muted truncate">{subLabel}</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/welcome" })}
            aria-label="Sign out"
            title="Sign out"
            className="p-2 rounded-lg text-muted hover:text-text-primary hover:bg-card transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Global New Zoop Modal */}
      {composeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="New Zoop"
          className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center pt-20 p-4"
        >
          <div className="w-full max-w-lg bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <span className="text-sm font-bold text-text-primary">New Zoop</span>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                aria-label="Close composer"
                className="p-1.5 rounded-full text-muted hover:text-text-primary hover:bg-subtle transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2">
              <ComposeZoop
                userInitial={initial}
                onPosted={() => {
                  setComposeOpen(false);
                  router.refresh();
                }}
              />
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
