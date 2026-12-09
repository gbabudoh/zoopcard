"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Search,
  Bell,
  Bookmark,
  User,
  PenSquare,
  Compass,
  Settings,
  Zap,
} from "lucide-react";
import ThemeToggle from "@/components/layout/ThemeToggle";

const navItems = [
  { href: "/", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/search", label: "Search", icon: Search },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 h-screen flex flex-col justify-between py-6 px-4 w-64 border-r border-border">
      {/* Logo */}
      <div>
        <Link href="/" className="flex items-center gap-2.5 px-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center">
            <Zap className="w-5 h-5 text-white" />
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
        <button className="mt-6 w-full py-2.5 bg-accent hover:bg-accent-hover text-white text-sm font-semibold rounded-full transition-colors flex items-center justify-center gap-2 cursor-pointer">
          <PenSquare className="w-4 h-4" />
          New Zoop
        </button>
      </div>

      {/* Bottom theme toggle & user card */}
      <div className="space-y-2">
        <ThemeToggle variant="segmented" />
        <div className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-subtle cursor-pointer transition-colors">
        <div className="w-10 h-10 rounded-full bg-cta-dark text-cta-dark-text flex items-center justify-center font-bold text-sm">
          Z
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold truncate">Zooper</p>
          <p className="text-xs text-muted truncate">@zooper</p>
        </div>
        </div>
      </div>
    </aside>
  );
}
